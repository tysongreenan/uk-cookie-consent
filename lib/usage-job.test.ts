import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PLAN_SETTINGS } from './plan-settings'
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
  accounts_with_views: ({ p_month }) => (p_month === '2027-03-01' ? tables.list : tables.lastMonth || []),
  // The database's own sums are tested in plan-usage.db.test.ts.
  settle_view_usage: (a) => {
    let m = tables.view_usage_months.find((r) => r.account_id === a.p_account_id && r.month === a.p_month)
    if (!m) tables.view_usage_months.push((m = { account_id: a.p_account_id, month: a.p_month, allowance: 0, topup_used: 0, waived: 0, stops_at: null }))
    Object.assign(m, { views: a.p_views, allowance: Math.max(m.allowance, a.p_allowance), ran_out_at: a.p_enforce && a.p_views > m.allowance ? m.ran_out_at ?? now.toISOString() : null })
    if (!m.ran_out_at) m.stops_at = null
    return m
  },
  claim_plan_notice: (a) => {
    const key = `${a.p_account_id} ${a.p_kind} ${a.p_period}`
    if (tables.plan_notices.some((n) => `${n.account_id} ${n.kind} ${n.period}` === key)) return false
    tables.plan_notices.push({ account_id: a.p_account_id, kind: a.p_kind, period: a.p_period, sent_at: null })
    return true
  },
})) as any, now)
const month = () => tables.view_usage_months[0]

beforeEach(() => {
  vi.stubEnv('NEW_PRICING_FROM', '2027-02-10')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  now = new Date('2027-03-10T12:00:00Z')
  tables = { User: [], Team: [], SimpleBanners: [], banner_stats: [], free_view_counts: [], view_accounts: [], view_usage_months: [], view_topups: [], plan_notices: [], list: [] }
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
    tables.banner_stats[0].impressions = free * 2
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

it('on the 1st, closes last month with the plan it had, not one bought since', async () => {
  account('a', 'pro_annual', free * 2)
  tables.banner_stats[0].date = '2027-02-27'
  tables.lastMonth = tables.list
  tables.list = []
  tables.lastMonth[0].views = PLAN_SETTINGS.pro_annual.monthlyViews
  tables.view_usage_months.push({ account_id: 'a', month: '2027-02-01', allowance: free, topup_used: 0, waived: 0, ran_out_at: null, stops_at: null })
  now = new Date('2027-03-01T03:00:00Z')
  await run()
  expect(tables.view_usage_months).toMatchObject([{ month: '2027-02-01', views: free * 2, allowance: free }])
})

it.each(['starter', 'pro_annual', 'business', 'business_max'] as const)('never stops a %s banner; tells them and us once', async (plan) => {
  account('a', plan, PLAN_SETTINGS[plan].monthlyViews * 2)
  await run()
  await run()
  expect(mail.sent.map((m) => m.subject)).toEqual(["This month's banner views are used up"])
  expect(mail.sent[0].text).toContain('Your banner stays on')
  expect(mail.admin).toHaveLength(1)
  expect(month().stops_at).toBeNull()
})

describe('accounts from before the new pricing', () => {
  const old = { created_at: '2026-01-01', upgraded_at: '2026-01-01' }

  it('get no limit and no stop, only notice of a limit at least 30 days away', async () => {
    account('a', 'free', free * 5, old)
    await run()
    await run()
    expect(mail.sent.map((m) => m.subject)).toEqual(['Your Free plan gets a view limit on May 1'])
    expect(tables.view_accounts).toEqual([{ account_id: 'a', limits_apply_from: '2027-05-01' }])
    expect(tables.view_usage_months.every((m) => !m.stops_at)).toBe(true)
  })

  it('are not told when the email fails, so the limit does not start either', async () => {
    account('a', 'free', free * 5, old)
    mail.works = false
    await run()
    expect(tables.view_accounts).toEqual([])
  })

  it('hear in groups, not all at once', async () => {
    for (let i = 0; i < MAX_LIMIT_NOTICES + 5; i++) account(`a${i}`, 'free', free * 5, old)
    await run()
    expect(mail.sent).toHaveLength(MAX_LIMIT_NOTICES)
  })
})

it.each([['free', 'view_usage_months', {}], ['free', 'view_accounts', { created_at: '2026-01-01', upgraded_at: '2026-01-01' }]] as const)(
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
  if (table === 'view_accounts') expect(tables.view_accounts).toEqual([{ account_id: 'a', limits_apply_from: '2027-05-01' }])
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
  it('yearly customers: the month after a renewal that is 30 to 45 days ahead', () => {
    expect(limitStartFor(row({ subscription_ends_at: '2027-04-15T00:00:00' }), now)).toBe('2027-05-01')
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
