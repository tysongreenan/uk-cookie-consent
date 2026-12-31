import { execFile, execFileSync } from 'child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { promisify } from 'util'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { planFunctions } from '../scripts/pricing-demo-functions.mjs'
import { YEARLY_PLANS, includedViews } from './plan-settings'
import { addDays } from './traffic-spike'
import { billingPeriod, billingYear, moveUp } from './usage-math'

// The money rules live in SQL, so they are tested against a real, throwaway Postgres.
// Skipped on machines without one (brew install postgresql).
const run = promisify(execFile)
const hasPostgres = (() => {
  try {
    execFileSync('initdb', ['--version'])
    return true
  } catch {
    return false
  }
})()

const MONTH = '2027-03-01'
let dir = ''

/** Runs SQL in its own connection; gives back the rows. */
async function sql(query: string): Promise<any[]> {
  const asJson = /^\s*(select|update)/i.test(query) ? `WITH q AS (${query}) SELECT coalesce(json_agg(q), '[]') FROM q` : query
  const { stdout } = await run('psql', ['-h', dir, '-U', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', asJson])
  return stdout.trim() ? JSON.parse(stdout) : []
}
const settle = async (views: number, { plan = 1000, enforce = true, month = MONTH } = {}) =>
  (await sql(`SELECT * FROM settle_view_usage('ann', 'month', '${month}', ('${month}'::date + interval '1 month')::date, ${views}, ${plan}, ${enforce})`))[0]
const credit = async (session: string, views = 10_000) =>
  (await sql(`SELECT credit_view_topup('ann', 'month', '${MONTH}', '${session}', 'pi_${session}', ${views}, 500, 'usd') AS added`))[0].added
const refund = (session: string, cents: number) => sql(`SELECT take_back_view_topup('pi_${session}', ${cents}, 500) AS account`)
const balance = async () => (await sql(`SELECT topup_balance FROM view_accounts WHERE account_id = 'ann'`))[0].topup_balance
const month = async () => (await sql(`SELECT * FROM view_periods WHERE account_id = 'ann' AND kind = 'month' AND starts_on = '${MONTH}'`))[0]

describe.skipIf(!hasPostgres)('top-ups and limits in the database', () => {
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'cbpg-'))
    // Postgres refuses to start on a Mac without a plain locale.
    const quiet = { stdio: 'ignore' as const, env: { ...process.env, LC_ALL: 'C' } }
    execFileSync('initdb', ['-D', join(dir, 'data'), '-U', 'postgres', '-A', 'trust', '--no-sync'], quiet)
    execFileSync('pg_ctl', ['-D', join(dir, 'data'), '-w', '-l', join(dir, 'log'), '-o', `-k ${dir} -c listen_addresses='' -c fsync=off`, 'start'], quiet)
    writeFileSync(join(dir, 'setup.sql'), `
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TABLE "User" (id TEXT PRIMARY KEY, email TEXT, name TEXT, "planTier" TEXT DEFAULT 'free', "currentTeamId" TEXT, "createdAt" timestamp(3) DEFAULT now(),
        "upgradedAt" timestamp(3), "subscriptionEndsAt" timestamp(3), "stripeSubscriptionId" TEXT, "stripePaymentIntentId" TEXT, "loyaltyUpgradeEligible" boolean DEFAULT false);
      CREATE TABLE "Team" (id TEXT PRIMARY KEY, owner_id TEXT);
      CREATE TABLE banner_stats (user_id TEXT, banner_id TEXT, date date, impressions integer);
      CREATE TABLE free_view_counts (user_id TEXT, banner_id TEXT, month date, views bigint);
      INSERT INTO "User" (id) VALUES ('ann');
      INSERT INTO "User" (id) SELECT 'p' || n FROM generate_series(0, 999) n;`)
    const [migration, accounts] = ['20261230000003_plan_usage', '20261230000004_accounts_with_views'].map((f) => join(__dirname, `../supabase/migrations/${f}.sql`))
    // Twice: the file says it can be run again safely.
    for (const file of [join(dir, 'setup.sql'), migration, migration, accounts, accounts]) {
      execFileSync('psql', ['-h', dir, '-U', 'postgres', '-q', '-v', 'ON_ERROR_STOP=1', '-f', file], quiet)
    }
  }, 60_000)

  afterAll(() => {
    execFileSync('pg_ctl', ['-D', join(dir, 'data'), '-m', 'immediate', 'stop'], { stdio: 'ignore' })
    rmSync(dir, { recursive: true, force: true })
  })

  beforeEach(() => sql('TRUNCATE view_accounts, view_periods, view_days, view_topups, plan_notices'))

  it('uses the included views first, then the top-up, then runs out', async () => {
    await credit('cs_1', 500)
    expect(await settle(1000)).toMatchObject({ topup_used: 0, ran_out_at: null })
    expect(await balance()).toBe(500)
    expect(await settle(1200)).toMatchObject({ topup_used: 200, ran_out_at: null })
    expect(await balance()).toBe(300)
    expect(await settle(1500)).toMatchObject({ topup_used: 500, ran_out_at: null })
    const over = await settle(1501)
    expect(over).toMatchObject({ topup_used: 500, ran_out_at: expect.any(String) })
    expect(await balance()).toBe(0)
    // The 7 days run from the first time, not from the latest check.
    expect((await settle(1900)).ran_out_at).toBe(over.ran_out_at)
  })

  it('gives the same answer when it runs twice, or many times at once', async () => {
    await credit('cs_1', 500)
    await Promise.all(Array.from({ length: 12 }, () => settle(1300)))
    expect(await balance()).toBe(200)
    expect(await month()).toMatchObject({ views: 1300, topup_used: 300 })
  })

  it('credits a repeated webhook once, also when the repeats arrive together', async () => {
    const answers = await Promise.all(Array.from({ length: 12 }, () => credit('cs_same')))
    expect(answers.filter(Boolean)).toHaveLength(1)
    expect(await credit('cs_same')).toBe(false)
    expect(await balance()).toBe(10_000)
  })

  it('keeps every top-up when payments and counts land at the same moment', async () => {
    await Promise.all([...Array.from({ length: 6 }, (_, i) => credit(`cs_${i}`, 1000)), ...Array.from({ length: 6 }, () => settle(900))])
    expect(await balance()).toBe(6000)
  })

  it('a top-up brings a stopped banner back whole, however far over it was', async () => {
    await settle(25_000)
    await sql(`UPDATE view_periods SET stops_at = now() RETURNING 1`)
    await credit('cs_1', 10_000)
    expect(await month()).toMatchObject({ ran_out_at: null, stops_at: null, waived: 24_000 })
    expect(await settle(25_000)).toMatchObject({ topup_used: 0, ran_out_at: null })
    expect(await balance()).toBe(10_000)
    // From here on views use the top-up, and it can run out again.
    expect(await settle(25_100)).toMatchObject({ topup_used: 100, ran_out_at: null })
    expect(await settle(35_001)).toMatchObject({ topup_used: 10_000, ran_out_at: expect.any(String), stops_at: null })
  })

  it('starts a new month from zero and carries the top-up over', async () => {
    await credit('cs_1', 1000)
    await settle(1400)
    expect(await settle(10, { month: '2027-04-01' })).toMatchObject({ topup_used: 0, ran_out_at: null })
    expect(await balance()).toBe(600)
    // A late count for the old month still lands there.
    await settle(1500)
    expect(await balance()).toBe(500)
  })

  it('a month or year that is over takes nothing more from the balance, but can give back', async () => {
    const LAST = '2025-05-01'
    const late = (views: number) => settle(views, { month: LAST })
    await late(1400)
    await credit('cs_1', 1000)
    expect(await late(1500)).toMatchObject({ topup_used: 0, views: 1500 })
    expect(await balance()).toBe(1000)
    await sql(`UPDATE view_periods SET topup_used = 300 RETURNING 1`)
    await late(1100)
    expect(await balance()).toBe(1200)
  })

  it('gives top-up views back when the count is corrected', async () => {
    await credit('cs_1', 1000)
    await settle(1800)
    expect(await balance()).toBe(200)
    await settle(1300)
    expect(await balance()).toBe(700)
  })

  it('a count never changes what a period has, whatever plan the caller thinks it is', async () => {
    await settle(100)
    expect(await settle(100, { plan: 3_000_000 })).toMatchObject({ allowance: 1000, plan_views: 1000 })
  })

  it('uses nothing up while no limit applies', async () => {
    await credit('cs_1', 1000)
    expect(await settle(50_000, { enforce: false })).toMatchObject({ views: 50_000, topup_used: 0, ran_out_at: null })
    expect(await balance()).toBe(1000)
  })

  it('takes a refunded top-up back once, and never below zero', async () => {
    await credit('cs_1', 1000)
    await refund('cs_1', 250)
    expect(await balance()).toBe(500)
    await Promise.all([refund('cs_1', 250), refund('cs_1', 250)])
    expect(await balance()).toBe(500)
    await settle(1400)
    expect(await refund('cs_1', 500)).toEqual([{ account: 'ann' }])
    expect(await balance()).toBe(0)
    expect(await refund('cs_unknown', 500)).toEqual([{ account: null }])
  })

  describe('a billing year', () => {
    const YEAR = { start: '2027-03-05', end: '2028-03-05' }
    const start = (views: number, year = YEAR) => sql(`SELECT start_view_year('ann', '${year.start}', '${year.end}', ${views})`)
    const move = async (from: number, to: number, day: string, year = YEAR) =>
      Number((await sql(`SELECT move_view_plan('ann', '${year.start}', '${year.end}', '${day}', ${from}, ${to}) AS added`))[0].added)
    const count = async (views: number, year = YEAR, enforce = true) =>
      (await sql(`SELECT * FROM settle_view_usage('ann', 'year', '${year.start}', '${year.end}', ${views}, 1, ${enforce})`))[0]
    const row = async (year = YEAR) => (await sql(`SELECT * FROM view_periods WHERE account_id = 'ann' AND kind = 'year' AND starts_on = '${year.start}'`))[0]
    const STARTER = includedViews('starter')
    const PRO = includedViews('pro_annual')
    const BUSINESS = includedViews('business')

    it('starts with the whole total, also when the message comes twice or at the same time', async () => {
      await settle(5000)
      await sql(`UPDATE view_periods SET stops_at = now() RETURNING 1`)
      await Promise.all(Array.from({ length: 8 }, () => start(PRO)))
      expect(await row()).toMatchObject({ allowance: PRO, plan_views: PRO, ends_on: YEAR.end })
      expect((await sql(`SELECT year_anchor FROM view_accounts`))[0].year_anchor).toBe(YEAR.start)
      // A free banner that had stopped is on again.
      expect(await month()).toMatchObject({ stops_at: null })
    })

    it('moving up adds the difference for the days left, once', async () => {
      await start(STARTER)
      const half = '2027-09-05'
      const answers = await Promise.all(Array.from({ length: 8 }, () => move(STARTER, PRO, half)))
      const added = answers.filter((n) => n !== 0)
      expect(added).toEqual([moveUp('starter', 'pro_annual', YEAR, half).views])
      expect((await row()).allowance).toBe(STARTER + added[0])
    })

    it('makes the same sum as the page shows before they pay, for every plan and day', async () => {
      const pairs = YEARLY_PLANS.flatMap((from) => YEARLY_PLANS.filter((to) => to !== from).map((to) => [from, to] as const))
      const years = [YEAR, billingYear('2028-02-29', '2028-02-29'), billingYear('2027-02-28', '2027-02-28')]
      const cases = years.flatMap((year) => pairs.flatMap(([from, to]) => [0, 1, 58, 181, 182, 363, 364, 365].map((n) => ({ from, to, year, day: addDays(year.start, n) }))))
      const rows = await sql(`SELECT n, move_view_plan('p' || n, s::date, e::date, d::date, f, t) AS added FROM json_to_recordset('${JSON.stringify(
        cases.map((c, n) => ({ n, s: c.year.start, e: c.year.end, d: c.day, f: includedViews(c.from), t: includedViews(c.to) })))}') AS c(n int, s text, e text, d text, f bigint, t bigint) ORDER BY n`)
      expect(rows.map((r) => Number(r.added))).toEqual(cases.map((c) => moveUp(c.from, c.to, c.year, c.day).views + 0))
    })

    it('makes the same sum for a plan paid by the month, in short and long months', async () => {
      const pairs = YEARLY_PLANS.flatMap((from) => YEARLY_PLANS.filter((to) => to !== from).map((to) => [from, to] as const))
      const months = ['2027-02-27', '2027-02-28', '2027-04-30', '2028-02-29'].map((d) => billingPeriod('2027-01-31', d, 'month'))
      const cases = months.flatMap((month) => pairs.flatMap(([from, to]) => [0, 1, 13, 27, 28, 30, 31].map((n) => ({ from, to, month, day: addDays(month.start, n) })).filter((c) => c.day <= month.end)))
      const rows = await sql(`SELECT n, move_view_plan('p' || n, s::date, e::date, d::date, f, t) AS added FROM json_to_recordset('${JSON.stringify(
        cases.map((c, n) => ({ n, s: c.month.start, e: c.month.end, d: c.day, f: includedViews(c.from, 'month'), t: includedViews(c.to, 'month') })))}') AS c(n int, s text, e text, d text, f bigint, t bigint) ORDER BY n`)
      expect(rows.map((r) => Number(r.added))).toEqual(cases.map((c) => moveUp(c.from, c.to, c.month, c.day, 'month').views + 0))
    })

    it('a month after a month: its own row and allowance, nothing carried over, and the balance goes last', async () => {
      const [march, april] = ['2027-03-05', '2027-04-05'].map((d) => billingPeriod('2027-03-05', d, 'month'))
      const views = includedViews('starter', 'month')
      const settle = (m: typeof march, used: number) => sql(`SELECT settle_view_usage(p_account_id => 'ann', p_kind => 'year', p_starts_on => '${m.start}', p_ends_on => '${m.end}', p_views => ${used}, p_plan_views => ${views}, p_enforce => true)::text`)
      await start(views, march)
      await sql(`UPDATE view_accounts SET topup_balance = 25000 WHERE account_id = 'ann' RETURNING 1`)
      const balance = async () => Number((await sql(`SELECT topup_balance FROM view_accounts WHERE account_id = 'ann'`))[0].topup_balance)
      await settle(march, views - 1)
      expect(await balance()).toBe(25_000)
      await settle(march, views + 4_000)
      expect(await balance()).toBe(21_000)
      await start(views, april)
      await settle(april, 10)
      expect(await balance()).toBe(21_000)
      expect(Number((await row(april)).allowance)).toBe(views)
      expect(Number((await row(march)).topup_used)).toBe(4_000)
      await settle(april, views + 1_000)
      expect(await balance()).toBe(20_000)
    })

    it('up and down again on one day leaves exactly what they had', async () => {
      await start(STARTER)
      for (const day of ['2027-04-01', '2027-08-09', '2028-03-04']) {
        await move(STARTER, BUSINESS, day)
        await move(BUSINESS, PRO, day)
        await move(PRO, STARTER, day)
      }
      expect(await row()).toMatchObject({ allowance: STARTER, plan_views: STARTER })
    })

    it('going up and down for a while pays out only the days in between', async () => {
      await start(STARTER)
      await move(STARTER, PRO, '2027-04-01')
      await move(PRO, STARTER, '2027-04-11')
      expect((await row()).allowance).toBe(STARTER + Math.round(((PRO - STARTER) * 339) / 366) - Math.round(((PRO - STARTER) * 329) / 366))
    })

    it('moving down never leaves less than nothing', async () => {
      await start(STARTER)
      await move(PRO, STARTER, YEAR.start)
      expect((await row()).allowance).toBe(STARTER)
      await sql(`UPDATE view_periods SET allowance = 10, plan_views = ${PRO} RETURNING 1`)
      await move(PRO, STARTER, YEAR.start)
      expect((await row()).allowance).toBe(0)
    })

    it('moving down leaves the balance alone: what was used before was in the bigger plan', async () => {
      await start(PRO)
      await sql(`SELECT credit_view_topup('ann', 'year', '${YEAR.start}', 'cs_y', 'pi_cs_y', 200000, 1000, 'usd')`)
      await count(2_000_000)
      await move(PRO, STARTER, '2027-09-21')
      const { allowance, waived } = await row()
      expect(allowance + waived).toBe(2_000_000)
      expect(await count(2_000_000)).toMatchObject({ topup_used: 0, ran_out_at: null })
      expect(await count(2_000_700)).toMatchObject({ topup_used: 700, ran_out_at: null })
      expect(await balance()).toBe(199_300)
    })

    it('going down and up again, any number of times, adds nothing', async () => {
      await start(PRO)
      await count(2_000_000)
      for (let i = 0; i < 3; i++) {
        await move(PRO, STARTER, '2027-09-21')
        await move(STARTER, PRO, '2027-09-21')
      }
      expect(await row()).toMatchObject({ allowance: PRO, waived: 0, waived_by_move: 0 })
      // What went over on the small plan is let go, as with any move up. Nothing else is.
      await move(PRO, STARTER, '2027-09-21')
      await count(2_000_700)
      await move(STARTER, PRO, '2027-09-21')
      expect(await row()).toMatchObject({ allowance: PRO, waived: 700, waived_by_move: 0 })
    })

    it('a start day that turns out a few days off moves the year along; another year is left alone', async () => {
      const note = (anchor: string, year = billingYear(anchor, '2027-06-01')) => sql(`SELECT note_view_year('ann', '${anchor}', '${year.start}', '${year.end}')`)
      await start(STARTER)
      await sql(`SELECT credit_view_topup('ann', 'year', '${YEAR.start}', 'cs_y', 'pi_cs_y', 25000, 500, 'usd')`)
      await count(STARTER + 10_000)
      await note(YEAR.start)
      await note('2027-03-07')
      await note('2027-03-07')
      const moved = { start: '2027-03-07', end: '2028-03-07' }
      expect(await count(STARTER + 10_000, moved)).toMatchObject({ topup_used: 10_000 })
      expect(await sql('SELECT starts_on, ends_on FROM view_periods')).toEqual([{ starts_on: moved.start, ends_on: moved.end }])
      expect(await balance()).toBe(15_000)
      await note('2027-03-07', billingYear('2027-03-07', '2028-04-01'))
      expect(await row(moved)).toBeTruthy()
    })

    it('moving up while over buys new views: what went over is let go', async () => {
      await start(STARTER)
      expect((await count(STARTER + 50_000)).ran_out_at).not.toBeNull()
      const added = await move(STARTER, PRO, '2027-12-01')
      expect(await row()).toMatchObject({ waived: 50_000, ran_out_at: null })
      expect((await count(STARTER + 50_000 + added)).ran_out_at).toBeNull()
      expect((await count(STARTER + 50_001 + added)).ran_out_at).not.toBeNull()
    })

    it('added views used before a move come back when the bigger total covers them', async () => {
      await start(STARTER)
      await sql(`SELECT credit_view_topup('ann', 'year', '${YEAR.start}', 'cs_y', 'pi_cs_y', 25000, 500, 'usd')`)
      await count(STARTER + 20_000)
      expect(await balance()).toBe(5_000)
      await move(STARTER, PRO, '2027-06-01')
      await count(STARTER + 20_000)
      expect(await balance()).toBe(25_000)
      // Refunded ones don't.
      await refund('cs_y', 500)
      await count(STARTER)
      expect(await balance()).toBe(0)
    })

    it('does not hand refunded views out again when the plan gets bigger', async () => {
      await start(STARTER)
      await sql(`SELECT credit_view_topup('ann', 'year', '${YEAR.start}', 'cs_y', 'pi_cs_y', 25000, 500, 'usd')`)
      await count(STARTER + 25_000)
      await refund('cs_y', 500)
      expect(await count(STARTER + 25_000)).toMatchObject({ topup_used: 0, ran_out_at: null })
      await move(STARTER, PRO, '2027-06-01')
      await count(STARTER + 25_000)
      expect(await balance()).toBe(0)
    })

    it('a new year starts from its own total and keeps the added views', async () => {
      const next = { start: '2028-03-05', end: '2029-03-05' }
      await start(STARTER)
      await sql(`SELECT credit_view_topup('ann', 'year', '${YEAR.start}', 'cs_y', 'pi_cs_y', 25000, 500, 'usd')`)
      await count(STARTER + 10_000)
      await sql(`SELECT * FROM settle_view_usage('ann', 'year', '${next.start}', '${next.end}', 7, ${STARTER}, true)`)
      expect(await row(next)).toMatchObject({ allowance: STARTER, topup_used: 0, views: 7 })
      expect(await balance()).toBe(15_000)
    })

    it('Free after it: the day never goes back, and no stop is left behind', async () => {
      await settle(5000)
      await sql(`UPDATE view_periods SET stops_at = now() RETURNING 1`)
      for (const day of ['2027-06-10', '2027-06-10', '2027-06-01']) await sql(`SELECT start_view_free('ann', '${day}')`)
      expect((await sql(`SELECT free_from FROM view_accounts`))[0].free_from).toBe('2027-06-10')
      expect((await month()).stops_at).toBeNull()
    })
  })

  it('the stand-in for the demo and the webhook tests gives the same answers', async () => {
    const tables: Record<string, any[]> = {}
    const pretend = planFunctions(() => tables)
    // Always the same made-up order of things.
    let seed = 7
    const pick = <T,>(list: T[]): T => list[(seed = (seed * 48271) % 2147483647) % list.length]
    const YEAR = ['2027-03-05', '2028-03-05']
    const plans = YEARLY_PLANS.map((plan) => includedViews(plan))
    const quote = (v: unknown) => (typeof v === 'string' ? `'${v}'` : String(v))
    const steps: [string, Record<string, unknown>][] = Array.from({ length: 120 }, (_, i) => {
      const who = { p_account_id: 'ann' }
      const year = { p_starts_on: YEAR[0], p_ends_on: YEAR[1] }
      const day = addDays(YEAR[0], pick([0, 3, 100, 200, 300, 364]))
      return pick<() => [string, Record<string, unknown>]>([
        () => ['settle_view_usage', { ...who, p_kind: 'year', ...year, p_views: pick([0, 90_000, 121_000, 200_000, 3_100_000, 13_000_000]), p_plan_views: plans[0], p_enforce: pick([true, true, true, false]) }],
        () => ['move_view_plan', { ...who, ...year, p_day: day, p_from_views: plans[0], p_to_views: pick(plans) }],
        () => ['credit_view_topup', { ...who, p_kind: 'year', p_starts_on: YEAR[0], p_session_id: `cs_${pick([i, 1])}`, p_payment_intent_id: `pi_${i}`, p_views: pick([25_000, 750_000]), p_amount_cents: 500, p_currency: 'usd' }],
        () => ['take_back_view_topup', { p_payment_intent_id: `pi_${pick([0, 1, 2, 3, 5, 8, 13].map((n) => i - n))}`, p_refunded_cents: pick([200, 333, 500]), p_charged_cents: 500 }],
        () => ['note_view_year', { ...who, p_anchor: pick(['2027-03-05', '2026-03-05']), p_starts_on: YEAR[0], p_ends_on: YEAR[1] }],
        () => ['start_view_free', { ...who, p_day: day }],
        ...(i % 10 ? [] : [() => ['start_view_year', { ...who, ...year, p_plan_views: pick(plans) }] as [string, Record<string, unknown>]]),
      ])()
    })
    const look = (acct: any, m: any) => ({
      balance: acct?.topup_balance, anchor: acct?.year_anchor, free: acct?.free_from, plan: m?.plan_views, allowance: m?.allowance, used: m?.topup_used, waived: m?.waived, byMove: m?.waived_by_move, out: Boolean(m?.ran_out_at),
    })
    for (const [name, args] of steps) {
      pretend[name](args)
      await sql(`SELECT ${name}(${Object.entries(args).map(([k, v]) => `${k} => ${quote(v)}`).join(', ')})::text`)
      const [acct] = await sql('SELECT * FROM view_accounts')
      const [m] = await sql("SELECT * FROM view_periods WHERE kind = 'year'")
      expect(look(tables.view_accounts[0], tables.view_periods?.[0]), name).toEqual(look(acct, m))
    }
  }, 60_000)

  it('lets one sender claim an email, and a dead claim be retried', async () => {
    const claim = async () => (await sql(`SELECT claim_plan_notice('ann', 'used_100', '${MONTH}') AS mine`))[0].mine
    // The demo's stand-in has to answer the same: first claim, too soon, an hour later, and after it was sent.
    const pretend = { plan_notices: [] as any[] }
    const claimPretend = () => planFunctions(() => pretend).claim_plan_notice({ p_account_id: 'ann', p_kind: 'used_100', p_period: MONTH })
    expect([claimPretend(), claimPretend()]).toEqual([true, false])
    pretend.plan_notices[0].claimed_at = new Date(Date.now() - 7_200_000).toISOString()
    expect(claimPretend()).toBe(true)
    Object.assign(pretend.plan_notices[0], { claimed_at: new Date(Date.now() - 7_200_000).toISOString(), sent_at: new Date().toISOString() })
    expect(claimPretend()).toBe(false)
    expect((await Promise.all(Array.from({ length: 8 }, claim))).filter(Boolean)).toHaveLength(1)
    await sql(`UPDATE plan_notices SET claimed_at = now() - interval '2 hours' RETURNING 1`)
    expect(await claim()).toBe(true)
    await sql(`UPDATE plan_notices SET claimed_at = now() - interval '2 hours', sent_at = now() RETURNING 1`)
    expect(await claim()).toBe(false)
  })

  it('adds up views per account: workspace banners go to its owner, both counters count, other months do not', async () => {
    await sql(`
      INSERT INTO "User" (id, "currentTeamId", "planTier") VALUES ('boss', 't', 'pro_annual'), ('helper', 't', 'free'), ('quiet', NULL, 'free');
      INSERT INTO "Team" VALUES ('t', 'boss');
      INSERT INTO banner_stats VALUES ('boss', 'b1', '2027-03-01', 10), ('helper', 'b2', '2027-03-31', 5), ('ann', 'b3', '2027-04-01', 99), ('ann', 'b3', '2027-02-28', 99);
      INSERT INTO free_view_counts VALUES ('ann', 'b3', '2027-03-01', 7), ('ann', 'b3', '2027-02-01', 70)`)
    const rows = await sql(`SELECT account_id, views, plan_tier FROM accounts_with_views('${MONTH}') ORDER BY account_id`)
    expect(rows).toEqual([{ account_id: 'ann', views: 7, plan_tier: 'free' }, { account_id: 'boss', views: 15, plan_tier: 'pro_annual' }])
    // A paid plan without any views is still looked at; a Free one isn't.
    await sql(`INSERT INTO "User" (id, "planTier") VALUES ('still', 'starter') ON CONFLICT DO NOTHING`)
    await sql(`INSERT INTO view_accounts (account_id, year_anchor) VALUES ('still', '2027-01-01'), ('quiet', '2027-01-01'), ('boss', '2027-01-01')`)
    expect((await sql(`SELECT account_id, views FROM accounts_with_views('${MONTH}') ORDER BY account_id`)).map((r) => [r.account_id, r.views])).toEqual([['ann', 7], ['boss', 15], ['still', 0]])
  })

  it('remembers who turned the monthly report off, whatever their plan does', async () => {
    await sql(`INSERT INTO view_accounts (account_id, monthly_report_off_at) VALUES ('ann', now()) ON CONFLICT (account_id) DO UPDATE SET monthly_report_off_at = now()`)
    await sql(`SELECT start_view_free('ann', '2027-03-05')::text`)
    await sql(`SELECT start_view_year('ann', '2027-04-05', '2028-04-05', 12000000)::text`)
    expect((await sql(`SELECT monthly_report_off_at IS NOT NULL AS off FROM view_accounts WHERE account_id = 'ann'`))[0].off).toBe(true)
  })

  it('is closed to everyone but the service role', async () => {
    const rows = await sql(`SELECT has_table_privilege('anon', 'view_accounts', 'SELECT') AS t,
      has_function_privilege('anon', 'credit_view_topup(text, text, date, text, text, bigint, integer, text)', 'EXECUTE') AS f`)
    expect(rows).toEqual([{ t: false, f: false }])
  })
})
