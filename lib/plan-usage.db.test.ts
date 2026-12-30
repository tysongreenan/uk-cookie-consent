import { execFile, execFileSync } from 'child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { promisify } from 'util'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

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
const settle = async (views: number, { allowance = 1000, enforce = true, month = MONTH } = {}) =>
  (await sql(`SELECT * FROM settle_view_usage('ann', '${month}', ${views}, ${allowance}, ${enforce})`))[0]
const credit = async (session: string, views = 10_000) =>
  (await sql(`SELECT credit_view_topup('ann', '${MONTH}', '${session}', 'pi_${session}', ${views}, 500, 'usd') AS added`))[0].added
const refund = (session: string, cents: number) => sql(`SELECT take_back_view_topup('pi_${session}', ${cents}, 500) AS account`)
const balance = async () => (await sql(`SELECT topup_balance FROM view_accounts WHERE account_id = 'ann'`))[0].topup_balance
const month = async () => (await sql(`SELECT * FROM view_usage_months WHERE account_id = 'ann' AND month = '${MONTH}'`))[0]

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
      INSERT INTO "User" (id) VALUES ('ann');`)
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

  beforeEach(() => sql('TRUNCATE view_accounts, view_usage_months, view_topups, plan_notices'))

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
    await sql(`UPDATE view_usage_months SET stops_at = now() RETURNING 1`)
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

  it('gives top-up views back when the count is corrected or the plan gets bigger', async () => {
    await credit('cs_1', 1000)
    await settle(1800)
    expect(await balance()).toBe(200)
    await settle(1300)
    expect(await balance()).toBe(700)
    await settle(1800, { allowance: 10_000 })
    expect(await balance()).toBe(1000)
    // Back to the smaller plan: this month keeps the bigger allowance.
    expect(await settle(5000)).toMatchObject({ allowance: 10_000, topup_used: 0 })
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

  it('does not hand refunded views out again when the plan gets bigger', async () => {
    await credit('cs_1', 1000)
    await settle(2000)
    await refund('cs_1', 500)
    expect(await settle(2000)).toMatchObject({ topup_used: 0, ran_out_at: null })
    await settle(2000, { allowance: 10_000 })
    expect(await balance()).toBe(0)
  })

  it('lets one sender claim an email, and a dead claim be retried', async () => {
    const claim = async () => (await sql(`SELECT claim_plan_notice('ann', 'used_100', '${MONTH}') AS mine`))[0].mine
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
  })

  it('is closed to everyone but the service role', async () => {
    const rows = await sql(`SELECT has_table_privilege('anon', 'view_accounts', 'SELECT') AS t,
      has_function_privilege('anon', 'credit_view_topup(text, date, text, text, bigint, integer, text)', 'EXECUTE') AS f`)
    expect(rows).toEqual([{ t: false, f: false }])
  })
})
