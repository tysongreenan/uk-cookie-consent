import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PLAN_SETTINGS, includedViews } from './plan-settings'
import { planFunctions } from '../scripts/pricing-demo-functions.mjs'
import { fakeSupabase } from './test-support/fake-supabase'
import { MAX_LIMIT_NOTICES, limitStartFor, runUsageJob, type AccountRow } from './usage-job'

const mail = vi.hoisted(() => ({ sent: [] as { to: string; subject: string; text: string }[], works: true, admin: [] as string[] }))
vi.mock('./email', () => ({ sendEmail: async (m: any) => (mail.works && mail.sent.push(m), mail.works) }))
vi.mock('./admin-email', () => ({ notifyAdmins: async (subject: string) => (mail.admin.push(subject), true) }))
const purged = vi.hoisted(() => [] as string[])
vi.mock('./banner-cache', () => ({ invalidateBannerCache: async (id: string) => void purged.push(id) }))

let now = new Date('2027-03-10T12:00:00Z')
const free = PLAN_SETTINGS.free.monthlyViews
let tables: Record<string, any[]>
/** A table whose updates fail. */
let broken = ''

/** One account with one banner. `views` were all counted on the 9th. */
function account(id: string, planTier: string, views: number, extra: Partial<AccountRow> & Record<string, unknown> = {}) {
  const created = extra.created_at ?? '2027-03-01'
  tables.User.push({ id, email: `${id}@example.com`, name: 'Ann Lee', planTier, currentTeamId: null, createdAt: created, upgradedAt: extra.upgraded_at ?? created, stripePaymentIntentId: null, loyaltyUpgradeEligible: false })
  tables.SimpleBanners.push({ id: `b-${id}`, name: 'Shop', userId: id })
  tables.banner_stats.push({ user_id: id, banner_id: `b-${id}`, date: '2027-03-09', impressions: views, accepts: views / 2, rejects: 0 })
  if (extra.limits_apply_from) tables.view_accounts.push({ account_id: id, topup_balance: 0, limits_apply_from: extra.limits_apply_from })
  tables.list.push({
    account_id: id, views, plan_tier: planTier, email: `${id}@example.com`, name: 'Ann Lee', created_at: created, upgraded_at: created,
    subscription_ends_at: null, has_subscription: false, owns_lifetime: false, limits_apply_from: null, last_settled: null, ...extra,
  })
}
const failing = (db: any) => ({ ...db, from: (table: string) => {
  const query = db.from(table)
  if (table === broken) {
    const fail = { error: { message: 'database down' } }
    const refuse: any = { eq: () => refuse, is: () => refuse, not: () => refuse, then: (done: any) => Promise.resolve(fail).then(done) }
    query.update = () => refuse
    query.upsert = () => refuse
  }
  return query
} })
const run = () => runUsageJob(failing(fakeSupabase(tables, {
  accounts_with_views: ({ p_month }) => (p_month >= '2027-03-01' ? tables.list : tables.lastMonth || []),
  ...planFunctions(() => tables, () => now),
})) as any, now)
const month = () => tables.view_periods[0]

beforeEach(() => {
  vi.stubEnv('NEW_PRICING_FROM', '2027-02-10')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  now = new Date('2027-03-10T12:00:00Z')
  tables = { User: [], Team: [], SimpleBanners: [], banner_stats: [], free_view_counts: [], view_accounts: [], view_periods: [], view_days: [], view_topups: [], plan_notices: [], list: [] }
  Object.assign(mail, { sent: [], works: true, admin: [] })
  purged.length = 0
  broken = ''
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

it('does nothing at all while the new pricing is off', async () => {
  vi.stubEnv('NEW_PRICING_FROM', '')
  account('a', 'free', free * 3)
  expect(await run()).toEqual({ checked: 0, sent: 0, failed: 0, left: 0 })
  expect(mail.sent).toEqual([])
})

it('leaves accounts with plenty left alone', async () => {
  account('a', 'free', free * 0.5)
  account('b', 'pro_lifetime', 9_000_000)
  expect(await run()).toMatchObject({ checked: 0, sent: 0 })
})

it('warns once near the limit, and again only after something was bought', async () => {
  account('a', 'free', free * 0.9)
  await run()
  await run()
  expect(mail.sent.map((m) => m.subject)).toEqual(["You've used 90% of your views"])
  tables.view_topups.push({ account_id: 'a', created_at: '2027-03-10', amount_cents: 500, currency: 'usd', views: 10, views_taken_back: 0 })
  await run()
  expect(mail.sent).toHaveLength(2)
})

describe('a free account that ran out', () => {
  it('hears the day its banner stops, and only then gets that day', async () => {
    account('a', 'free', free * 2)
    await run()
    expect(mail.sent[0].subject).toBe('Your cookie banner stops on March 17')
    expect(mail.sent[0].text).toContain("visitors aren't asked for consent")
    expect(month().stops_at).toBe('2027-03-17T12:00:00.000Z')
    now = new Date('2027-03-11T12:00:00Z')
    await run()
    expect(mail.sent).toHaveLength(1)
    expect(month().stops_at).toBe('2027-03-17T12:00:00.000Z')
  })

  it('keeps its banner when the email could not be sent, and hears next hour', async () => {
    account('a', 'free', free * 2)
    mail.works = false
    expect(await run()).toMatchObject({ failed: 1 })
    expect(month().stops_at).toBeNull()
    mail.works = true
    await run()
    expect(mail.sent).toHaveLength(1)
    expect(month().stops_at).not.toBeNull()
  })

  it('is not stopped when its views come back before the week is over', async () => {
    now = new Date('2027-03-26T12:00:00Z')
    account('a', 'free', free * 2)
    await run()
    expect(mail.sent[0].subject).toBe("This month's banner views are used up")
    expect(month().stops_at).toBeNull()
  })

  it('gets a new email and a new week when a corrected count dips and climbs again', async () => {
    account('a', 'free', free * 2)
    await run()
    tables.banner_stats[0].impressions = free * 0.9
    now = new Date('2027-03-11T12:00:00Z')
    await run()
    expect(month().stops_at).toBeNull()
    tables.banner_stats.push({ ...tables.banner_stats[0], date: '2027-03-12', impressions: free })
    now = new Date('2027-03-12T12:00:00Z')
    await run()
    expect(mail.sent.at(-1)!.subject).toBe('Your cookie banner stops on March 19')
    expect(month().stops_at).toBe('2027-03-19T12:00:00.000Z')
  })

  it('hears once that the banner is off, and the CDN copy goes', async () => {
    account('a', 'free', free * 2)
    await run()
    now = new Date('2027-03-17T13:00:00Z')
    await run()
    await run()
    expect(mail.sent.map((m) => m.subject)).toEqual(['Your cookie banner stops on March 17', 'Your cookie banner is off'])
    expect(purged).toEqual(['b-a'])
  })
})

it('on the 1st, gives last month its final count, but not for a plan bought since', async () => {
  const february = { kind: 'month', starts_on: '2027-02-01', ends_on: '2027-03-01', plan_views: free, allowance: free, topup_used: 0, waived: 0, views: 1, ran_out_at: null, stops_at: null }
  for (const [id, plan] of [['a', 'free'], ['b', 'pro_annual']]) {
    account(id, plan, free * 2)
    tables.view_periods.push({ account_id: id, ...february })
  }
  tables.banner_stats.forEach((row) => (row.date = '2027-02-27'))
  tables.lastMonth = tables.list
  tables.list = []
  now = new Date('2027-03-01T03:00:00Z')
  await run()
  expect(tables.view_periods.map((p) => [p.account_id, p.starts_on, p.views])).toEqual([['a', '2027-02-01', free * 2], ['b', '2027-02-01', 1]])
})

describe('paid plans', () => {
  /** What accounts_with_views says: when the account was last looked at. */
  const looked = () => { tables.list[0].last_settled = tables.view_periods.map((p) => p.updated_at).sort().at(-1) ?? null }
  const runAt = async (time: string) => { now = new Date(time); vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(now); looked(); return run() }

  it.each(['starter', 'pro_annual', 'business', 'business_max'] as const)('%s: a month far over its monthly number is nothing to write about', async (plan) => {
    account('a', plan, PLAN_SETTINGS[plan].monthlyViews * 5)
    expect(await run()).toMatchObject({ checked: 1, sent: 0 })
  })

  it.each(['starter', 'pro_annual', 'business', 'business_max'] as const)('%s: a used up year never stops the banner; tells them and us once', async (plan) => {
    account('a', plan, includedViews(plan) * 2)
    await runAt('2027-03-10T12:00:00Z')
    await runAt('2027-03-11T12:00:00Z')
    expect(mail.sent.map((m) => m.subject)).toEqual(["This year's banner views are used up"])
    expect(mail.sent[0].text).toContain('Your banner is still on, and it stays on.')
    expect(mail.sent[0].text).toContain('March 1, 2028')
    // One button, straight to one $5 pack.
    expect(mail.sent[0].text).toContain(`Add ${PLAN_SETTINGS[plan].topupViews.toLocaleString('en-US')} views for $5: https://www.cookie-banner.ca/dashboard/usage?add=1`)
    expect(mail.admin).toHaveLength(1)
    expect(month().stops_at).toBeNull()
  })

  it('are looked at once a day, not every hour', async () => {
    account('a', 'pro_annual', 100)
    expect(await run()).toMatchObject({ checked: 1 })
    expect(await runAt('2027-03-10T23:00:00Z')).toMatchObject({ checked: 0 })
    expect(await runAt('2027-03-11T00:00:00Z')).toMatchObject({ checked: 1 })
  })

  it('hear at 80% of the year, with the day it starts again', async () => {
    account('a', 'pro_annual', includedViews('pro_annual') * 0.85)
    await run()
    expect(mail.sent.map((m) => m.subject)).toEqual(["You've used 85% of your views for the year"])
    expect(mail.sent[0].text).toContain('March 1, 2028')
  })

  it('are reminded every 30 days while they stay over, us only the first time', async () => {
    account('a', 'starter', includedViews('starter') * 2)
    const day0 = Date.parse('2027-03-10T12:00:00Z')
    const heard: number[] = []
    for (let day = 0; day <= 95; day++) if ((await runAt(new Date(day0 + day * 86_400_000).toISOString())).sent) heard.push(day)
    expect(heard).toEqual([0, 30, 60, 90])
    expect(mail.sent.slice(1).every((m) => m.subject === 'Reminder: your banner views are used up')).toBe(true)
    expect(mail.sent[1].text.length).toBeLessThan(mail.sent[0].text.length)
    expect(mail.admin).toHaveLength(1)
  })

  it('never hear twice in a month when the count goes a little under and over again', async () => {
    account('a', 'starter', includedViews('starter') + 5)
    await runAt('2027-03-10T12:00:00Z')
    tables.banner_stats[0].impressions = includedViews('starter') - 5
    await runAt('2027-03-11T00:30:00Z')
    tables.banner_stats.push({ ...tables.banner_stats[0], date: '2027-03-12', impressions: 50 })
    await runAt('2027-03-12T12:00:00Z')
    expect(mail.sent.filter((m) => /used up/.test(m.subject))).toHaveLength(1)
  })

  it('hear nothing the day after adding views, and again when that balance is nearly gone', async () => {
    account('a', 'pro_annual', includedViews('pro_annual') + 5)
    await runAt('2027-03-10T12:00:00Z')
    const add = (at: string) => {
      tables.view_topups.unshift({ account_id: 'a', created_at: at, amount_cents: 500, currency: 'usd', views: 100_000, views_taken_back: 0 })
      tables.view_accounts[0].topup_balance += 100_000
    }
    add('2027-03-10T15:00:00Z')
    expect(await runAt('2027-03-11T12:00:00Z')).toMatchObject({ checked: 1, sent: 0 })
    tables.banner_stats.push({ ...tables.banner_stats[0], date: '2027-03-12', impressions: 85_000, accepts: 40_000 })
    await runAt('2027-03-13T12:00:00Z')
    expect(mail.sent.at(-1)!.subject).toMatch(/of your views for the year/)
    expect(mail.sent).toHaveLength(2)
    // Added before anything ran out: the same warning doesn't come back.
    add('2027-03-13T15:00:00Z')
    expect(await runAt('2027-03-14T12:00:00Z')).toMatchObject({ sent: 0 })
  })

  it('start again from zero at the renewal; the old year gets its last count, but nothing from the balance', async () => {
    account('a', 'starter', 100_000)
    tables.view_topups.push({ account_id: 'a', created_at: '2027-03-01', amount_cents: 500, currency: 'usd', views: 25_000, views_taken_back: 0 })
    tables.view_accounts.push({ account_id: 'a', topup_balance: 25_000, limits_apply_from: null, year_anchor: '2027-03-01', free_from: null })
    await run()
    // The last day of the year came in after the last look.
    tables.banner_stats.push({ user_id: 'a', banner_id: 'b-a', date: '2028-02-29', impressions: 30_000, accepts: 15_000, rejects: 0 }, { user_id: 'a', banner_id: 'b-a', date: '2028-03-01', impressions: 40, accepts: 20, rejects: 0 })
    await runAt('2028-03-01T00:30:00Z')
    expect(tables.view_periods).toMatchObject([
      { starts_on: '2027-03-01', views: 130_000, topup_used: 0 },
      { starts_on: '2028-03-01', views: 40, topup_used: 0, allowance: 120_000 },
    ])
    expect(tables.view_accounts[0].topup_balance).toBe(25_000)
  })
})

describe('accounts from before the new pricing', () => {
  const old = { created_at: '2026-01-01', upgraded_at: '2026-01-01' }

  it('get no limit and no stop, only notice of a limit at least 30 days away', async () => {
    account('a', 'free', free * 5, old)
    await run()
    await run()
    expect(mail.sent.map((m) => m.subject)).toEqual(['Your Free plan gets a view limit on May 1'])
    // The job has to hand the header on to the sender.
    expect((mail.sent[0] as { headers?: object }).headers).toEqual({ 'List-Unsubscribe': '<mailto:support@cookie-banner.ca?subject=unsubscribe>' })
    expect(tables.view_accounts).toMatchObject([{ account_id: 'a', limits_apply_from: '2027-05-01' }])
    expect(tables.view_periods.every((m) => !m.stops_at)).toBe(true)
  })

  it.each([
    // Counted by the date alone, these two were 29 days.
    ['2027-01-02T00:00:01Z', '2027-03-01'],
    ['2027-04-01T23:41:00Z', '2027-06-01'],
    ['2027-01-02T00:00:00Z', '2027-02-01'],
    ['2027-01-01T23:41:00Z', '2027-02-01'],
  ])('told at %s: the limit starts on %s, 30 whole days later or more', (at, starts) => {
    account('a', 'free', free * 5, old)
    const day = limitStartFor(tables.list[0], new Date(at))
    expect(day).toBe(starts)
    expect(Date.parse(day!) - Date.parse(at)).toBeGreaterThanOrEqual(30 * 86_400_000)
  })

  it('yearly: a renewal less than 30 whole days away waits for the next one', () => {
    account('a', 'pro_annual', 5, { ...old, subscription_ends_at: '2027-04-09T18:00:00', has_subscription: true })
    expect(limitStartFor(tables.list[0], new Date('2027-03-10T00:00:00Z'))).toBe('2027-04-09')
    expect(limitStartFor(tables.list[0], new Date('2027-03-10T12:00:00Z'))).toBeNull()
  })

  it('are not told when the email fails, so the limit does not start either', async () => {
    account('a', 'free', free * 5, old)
    mail.works = false
    await run()
    expect(tables.view_accounts).toEqual([])
  })

  it('yearly: no limit until the renewal, and the notice compares a year with a year', async () => {
    account('a', 'pro_annual', 2_000_000, { created_at: '2026-04-15', upgraded_at: '2026-04-15', subscription_ends_at: '2027-04-15T00:00:00', has_subscription: true })
    await run()
    expect(mail.sent[0].subject).toBe('Your Pro plan gets a view limit on April 15')
    expect(mail.sent[0].text).toContain('3,000,000 banner views a year')
    expect(mail.sent[0].text).toContain('in the last 12 months')
    expect(mail.sent[0].text).not.toContain('go over')
    expect(tables.view_accounts).toMatchObject([{ limits_apply_from: '2027-04-15' }])
    // The day it starts: a full year, and nothing from before.
    tables.list[0].limits_apply_from = '2027-04-15'
    now = new Date('2027-04-15T05:00:00Z')
    await run()
    expect(tables.view_periods.at(-1)).toMatchObject({ starts_on: '2027-04-15', ends_on: '2028-04-15', views: 0, allowance: 3_000_000 })
    expect(mail.sent).toHaveLength(1)
  })

  it('hear in groups, not all at once', async () => {
    for (let i = 0; i < MAX_LIMIT_NOTICES + 5; i++) account(`a${i}`, 'free', free * 5, old)
    await run()
    expect(mail.sent).toHaveLength(MAX_LIMIT_NOTICES)
  })
})

it.each([['free', 'view_periods', {}], ['free', 'view_accounts', { created_at: '2026-01-01', upgraded_at: '2026-01-01' }]] as const)(
  'sends the email once when what follows from it (%s, %s) fails, and finishes it next hour', async (plan, table, extra) => {
  vi.useFakeTimers({ toFake: ['Date'], now })
  account('a', plan, free * 5, extra)
  broken = table
  expect(await run()).toMatchObject({ failed: 1 })
  expect(mail.sent).toHaveLength(1)
  broken = ''
  now = new Date('2027-03-10T14:00:00Z')
  await run()
  expect(mail.sent).toHaveLength(1)
  if (table === 'view_accounts') expect(tables.view_accounts).toMatchObject([{ account_id: 'a', limits_apply_from: '2027-05-01' }])
  else expect(month().stops_at?.slice(0, 10)).toBe('2027-03-17')
})

describe('limitStartFor', () => {
  it('nobody gets a limit when there is no address to tell them', () => {
    expect(limitStartFor(row({ plan_tier: 'free', views: free, email: null }), now)).toBeNull()
  })
  const row = (extra: Partial<AccountRow>): AccountRow => ({
    account_id: 'a', views: 5_000_000, plan_tier: 'pro_annual', email: 'a@example.com', name: '', created_at: '2026-01-01', upgraded_at: '2026-05-01',
    subscription_ends_at: null, has_subscription: true, owns_lifetime: false, limits_apply_from: null, last_settled: null, ...extra,
  })
  it('yearly customers: the day of a renewal that is 30 to 45 days ahead', () => {
    expect(limitStartFor(row({ subscription_ends_at: '2027-04-15T00:00:00' }), now)).toBe('2027-04-15')
    expect(limitStartFor(row({ subscription_ends_at: '2027-04-01T00:00:00' }), now)).toBeNull()
    expect(limitStartFor(row({ subscription_ends_at: '2027-06-01T00:00:00' }), now)).toBeNull()
  })
  it('never lifetime owners, plans set up by hand, or anyone who was told already', () => {
    const due = { subscription_ends_at: '2027-04-15T00:00:00' }
    expect(limitStartFor(row({ ...due, owns_lifetime: true }), now)).toBeNull()
    expect(limitStartFor(row({ ...due, has_subscription: false }), now)).toBeNull()
    expect(limitStartFor(row({ ...due, limits_apply_from: '2027-04-15' }), now)).toBeNull()
    expect(limitStartFor(row({ plan_tier: 'pro_lifetime' }), now)).toBeNull()
  })
  it('free sites far below the limit are left in peace', () => {
    expect(limitStartFor(row({ plan_tier: 'free', views: free * 0.2 }), now)).toBeNull()
    expect(limitStartFor(row({ plan_tier: 'free', views: free }), now)).toBe('2027-05-01')
    expect(limitStartFor(row({ plan_tier: 'free', views: free }), new Date('2027-03-02T00:00:00Z'))).toBe('2027-04-01')
  })
})

it('a cancelled plan is not told a limit is coming, and does not hold up those who are', async () => {
  const renewing = { limits_apply_from: null, subscription_ends_at: '2027-04-20T00:00:00Z', has_subscription: true, created_at: '2026-04-20', upgraded_at: '2026-04-20' }
  for (let i = 0; i < MAX_LIMIT_NOTICES; i++) {
    account(`gone${i}`, 'pro_annual', 10, renewing)
    Object.assign(tables.User[i], { subscriptionStatus: 'ending', subscriptionEndsAt: '2027-04-20T00:00:00Z' })
  }
  account('stays', 'pro_annual', 10, renewing)
  await run()
  expect(mail.sent.map((m) => m.to)).toEqual(['stays@example.com'])
})

describe('paid by the month', () => {
  const day = 86_400_000
  /** Runs once a day for `days` days with the same views every day, and says on which days an email left. */
  async function live(perDay: number, days: number, each: (n: number) => void = () => {}) {
    account('a', 'starter', 0)
    Object.assign(tables.User[0], { billingCycle: 'monthly' })
    tables.banner_stats = []
    vi.useFakeTimers({ toFake: ['Date'] })
    const heard: string[] = []
    for (let n = 0; n < days; n++) {
      now = new Date(Date.parse('2027-03-01T12:00:00Z') + n * day)
      vi.setSystemTime(now)
      tables.banner_stats.push({ user_id: 'a', banner_id: 'b-a', date: now.toISOString().slice(0, 10), impressions: perDay, accepts: perDay / 2, rejects: 0 })
      each(n)
      const before = mail.sent.length
      tables.list[0].last_settled = tables.view_periods.map((p) => p.updated_at).sort().at(-1) ?? null
      await run()
      for (const m of mail.sent.slice(before)) heard.push(`${now.toISOString().slice(0, 10)} ${/used up/.test(m.subject) ? 'used up' : 'near'}`)
    }
    return heard
  }

  it('hears at 80% and at 100%, then not again for 90 days while every month is the same', async () => {
    const heard = await live(400, 130)
    // 10,000 a month at 400 a day: 80% on the 20th, all of it on the 25th. The 90 days end on June 24.
    expect(heard).toEqual(['2027-03-20 near', '2027-03-26 used up', '2027-06-26 used up'])
    expect(mail.admin).toHaveLength(2)
    expect(tables.view_periods.filter((p) => p.kind === 'year').map((p) => [p.starts_on, p.stops_at])).toEqual(['2027-03-01', '2027-04-01', '2027-05-01', '2027-06-01', '2027-07-01'].map((d) => [d, null]))
  })

  it('hears again after adding views, once those run low', async () => {
    const heard = await live(400, 75, (n) => {
      if (n !== 27) return
      tables.view_topups.unshift({ account_id: 'a', created_at: now.toISOString(), amount_cents: 500, currency: 'usd', views: 5_000, views_taken_back: 0 })
      world().topup_balance += 5_000
    })
    expect(heard.slice(0, 2)).toEqual(['2027-03-20 near', '2027-03-26 used up'])
    expect(heard.length).toBeGreaterThan(2)
    expect(heard.length).toBeLessThanOrEqual(4)
  })
  const world = () => tables.view_accounts[0]

  it('says month, not year, in the email', async () => {
    await live(400, 27)
    const [near, over] = mail.sent
    expect(near.text).toContain('of your 10,000 monthly views')
    expect(over.subject).toBe("This month's banner views are used up")
    expect(over.text).toContain('Your views start again on April 1, when your plan renews.')
    for (const m of mail.sent) expect(m.text).not.toMatch(/for the year|year of views|a year/)
  })

  it('says when a cancelled plan ends, and not that it renews', async () => {
    await live(400, 27, () => Object.assign(tables.User[0], { subscriptionStatus: 'ending', subscriptionEndsAt: '2027-04-01T12:00:00Z' }))
    const over = mail.sent.at(-1)!
    expect(over.text).toContain("Your plan ends on April 1, 2027, and won't renew.")
    expect(over.text).not.toContain('when your plan renews')
  })

  it('a month that is over gets its last count, and takes nothing more from the balance', async () => {
    await live(200, 33)
    expect(tables.view_periods.find((p) => p.starts_on === '2027-03-01')).toMatchObject({ views: 6_200, ends_on: '2027-04-01', allowance: 10_000 })
    expect(mail.sent).toEqual([])
  })
})
