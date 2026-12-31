import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { includedViews } from './plan-settings'
import { bannerMakers, loadUsage, loadViews, usageViewer } from './plan-usage'
import { fakeSupabase } from './test-support/fake-supabase'

const now = new Date('2027-03-20T12:00:00Z')
beforeEach(() => vi.stubEnv('NEW_PRICING_FROM', '2027-02-10'))
afterEach(() => vi.unstubAllEnvs())

const day = (user_id: string, banner_id: string, date: string, impressions: number) => ({ user_id, banner_id, date, impressions, accepts: 0, rejects: 0 })
function world() {
  return {
    User: [
      { id: 'owner', name: 'Olive', planTier: 'starter', currentTeamId: 'team', createdAt: '2027-03-01', upgradedAt: '2027-03-01' },
      { id: 'admin', planTier: 'free', currentTeamId: 'team' },
      { id: 'editor', planTier: 'free', currentTeamId: 'team' },
      { id: 'removed', planTier: 'free', currentTeamId: 'team' },
      { id: 'solo', planTier: 'free', currentTeamId: null, createdAt: '2027-03-01' },
    ],
    Team: [{ id: 'team', owner_id: 'owner' }],
    TeamMember: [{ team_id: 'team', user_id: 'admin', role: 'admin' }, { team_id: 'team', user_id: 'editor', role: 'editor' }],
    SimpleBanners: [{ id: 'b1', name: 'Shop', userId: 'owner' }, { id: 'b2', name: null, userId: 'editor' }],
    banner_stats: [day('owner', 'b1', '2027-03-15', 300), day('editor', 'b2', '2027-03-16', 200), day('editor', 'gone', '2027-03-16', 40), day('owner', 'b1', '2027-02-20', 70), day('solo', 'x', '2027-03-15', 9_999)],
    free_view_counts: [],
    view_accounts: [{ account_id: 'owner', topup_balance: 25_000 }],
    view_periods: [],
    view_days: [],
    view_topups: [],
  } as Record<string, any[]>
}
const db = (tables: Record<string, any[]>) => fakeSupabase(tables) as any

it('adds up everyone in the workspace, deleted banners too, and nobody else', async () => {
  const usage = await loadUsage(db(world()), 'owner', now)
  expect(usage.used).toBe(540)
  expect(usage.deletedBannerViews).toBe(40)
  expect(usage.banners).toEqual([{ id: 'b1', name: 'Shop', views: 300 }, { id: 'b2', name: 'Unnamed banner', views: 200 }])
  expect(usage.months).toEqual([{ month: '2027-02-01', views: 70 }, { month: '2027-03-01', views: 540 }])
  expect(usage.period).toEqual({ kind: 'year', paid: true, start: '2027-03-01', end: '2028-03-01', countFrom: '2027-03-01' })
  expect(usage.limit).toMatchObject({ included: 120_000, left: 144_460, topupLeft: 25_000, status: 'fine' })
})

it("uses top-ups only for views past the year's own", async () => {
  const tables = world()
  tables.banner_stats.push(day('owner', 'b1', '2027-03-17', 124_460))
  const usage = await loadUsage(db(tables), 'owner', now)
  expect(usage.used).toBe(125_000)
  expect(usage.limit).toMatchObject({ topupLeft: 20_000, topupUsed: 5_000 })
  // The job already moved 3,000 of them: the same views must not be taken twice.
  tables.view_accounts[0].topup_balance = 22_000
  tables.view_periods.push({ account_id: 'owner', kind: 'year', starts_on: '2027-03-01', allowance: 120_000, topup_used: 3_000, waived: 0, stops_at: null })
  expect((await loadUsage(db(tables), 'owner', now)).limit!.topupLeft).toBe(20_000)
})

it("counts an owner's own banners elsewhere while they work in another workspace", async () => {
  const tables = world()
  tables.Team.push({ id: 'other', owner_id: 'solo' })
  tables.User[0].currentTeamId = 'other'
  expect((await bannerMakers(db(tables), tables.User[0])).sort()).toEqual(['admin', 'editor', 'removed'])
})

it('shows usage to the owner and admins only', async () => {
  const who = (id: string) => usageViewer(db(world()), id)
  expect(await who('owner')).toMatchObject({ access: 'owner', accountId: 'owner' })
  expect(await who('solo')).toMatchObject({ access: 'owner', accountId: 'solo' })
  expect(await who('admin')).toEqual({ access: 'view', accountId: 'owner', ownerName: 'Olive', teamId: 'team' })
  expect(await who('editor')).toMatchObject({ access: 'none' })
  expect(await who('removed')).toMatchObject({ access: 'owner', accountId: 'removed' })
})

it('someone who owns Pro for life has no limit on Business either, so nothing to top up', async () => {
  const tables = world()
  Object.assign(tables.User[0], { planTier: 'business', stripePaymentIntentId: 'pi_1' })
  tables.banner_stats.push(day('owner', 'b1', '2027-03-17', 2_000_000))
  expect(await loadUsage(db(tables), 'owner', now)).toMatchObject({ plan: 'business', ownsLifetime: true, limit: null, fix: null })
})

it('Free after a paid plan ended has its own full month, counted from that day', async () => {
  const tables = world()
  Object.assign(tables.User[0], { planTier: 'free', upgradedAt: null, subscriptionStatus: 'canceled' })
  tables.view_accounts = [{ account_id: 'owner', topup_balance: 0, year_anchor: '2027-03-01', free_from: '2027-03-16' }]
  tables.view_periods.push({ account_id: 'owner', kind: 'year', starts_on: '2027-03-01', allowance: 3_000_000, topup_used: 0, waived: 0, stops_at: null })
  const usage = await loadUsage(db(tables), 'owner', now)
  expect(usage).toMatchObject({ used: 240, usedThisMonth: 540, resetsOn: '2027-04-01', limit: { included: 1_000, left: 760 } })
})

it('an old yearly customer with a limit since partway: only views from that day count, against a full year', async () => {
  const tables = world()
  Object.assign(tables.User[0], { planTier: 'pro_annual', createdAt: '2026-01-01', upgradedAt: '2026-06-01' })
  tables.view_accounts = [{ account_id: 'owner', topup_balance: 0, limits_apply_from: '2027-03-16' }]
  tables.banner_stats.push(day('owner', 'b1', '2027-03-14', 90_000_000))
  const usage = await loadUsage(db(tables), 'owner', now)
  expect(usage).toMatchObject({ used: 240, limit: { included: includedViews('pro_annual'), status: 'fine' }, period: { start: '2026-06-01', end: '2027-06-01', countFrom: '2027-03-16' } })
})

it('says when a year is not the plan\'s own total, and counts waived views as part of it', async () => {
  const tables = world()
  tables.view_periods.push({ account_id: 'owner', kind: 'year', starts_on: '2027-03-01', allowance: 90_000, topup_used: 0, waived: 5_000, stops_at: null })
  expect(await loadUsage(db(tables), 'owner', now)).toMatchObject({ partYear: true, limit: { included: 95_000 } })
})

it('says so too when only the waived views make the difference: a pack bought after going over', async () => {
  const tables = world()
  const plan = tables.User[0].planTier as 'starter'
  tables.view_periods.push({ account_id: 'owner', kind: 'year', starts_on: '2027-03-01', allowance: includedViews(plan), topup_used: 0, waived: 5_000, stops_at: null })
  expect(await loadUsage(db(tables), 'owner', now)).toMatchObject({ partYear: true, limit: { included: includedViews(plan) + 5_000 } })
})

it('one view in three months on a big plan still gives a usage page', async () => {
  const tables = world()
  tables.User[0].planTier = 'business_max'
  tables.banner_stats = [day('owner', 'b1', '2027-01-10', 1)]
  expect((await loadUsage(db(tables), 'owner', now)).limit).toMatchObject({ status: 'fine', runsOutOn: null, next: { kind: 'none' } })
})

it('an old Free account with notice gets the cheapest way on, and none when its views fit', async () => {
  const tables = world()
  Object.assign(tables.User[0], { planTier: 'free', createdAt: '2026-01-01', upgradedAt: null })
  tables.view_accounts = [{ account_id: 'owner', topup_balance: 0, limits_apply_from: '2027-05-01' }]
  expect(await loadUsage(db(tables), 'owner', now)).toMatchObject({ limitFrom: '2027-05-01', limit: null, fix: { step: { kind: 'topup' } } })
  tables.banner_stats = [day('owner', 'b1', '2027-03-10', 40)]
  tables.view_days = []
  expect(await loadUsage(db(tables), 'owner', now)).toMatchObject({ limitFrom: '2027-05-01', fix: null })
})

it('a cancelled plan carries the day it ends', async () => {
  const tables = world()
  Object.assign(tables.User[0], { subscriptionStatus: 'ending', subscriptionEndsAt: '2028-03-01T00:00:00' })
  expect((await loadUsage(db(tables), 'owner', now)).ends).toEqual({ on: '2028-03-01', then: 'free' })
})

it('keeps finished days once and adds a year up from them', async () => {
  const tables = world()
  const asked: string[] = []
  const real = db(tables)
  const watching = { from: (table: string) => {
    const query = real.from(table)
    if (table === 'banner_stats') { const { gte } = query; query.gte = (column: string, from: string) => (asked.push(from), gte(column, from)) }
    return query
  } } as any
  const load = (at: Date) => loadViews(watching, 'owner', ['owner', 'editor'], 'starter', at)
  const first = await load(now)
  // Quiet days are kept too, up to the day before yesterday.
  expect(tables.view_days).toHaveLength(27)
  expect(tables.view_days.at(-1)).toEqual({ account_id: 'owner', day: '2027-03-18', views: 0 })
  expect(tables.view_days.filter((d) => d.views).map((d) => [d.day, d.views])).toEqual([['2027-02-20', 70], ['2027-03-15', 300], ['2027-03-16', 240]])
  // A late count for a kept day changes nothing, and neither does the banner's history going away.
  tables.banner_stats = [day('owner', 'b1', '2027-02-20', 999), day('owner', 'b1', '2027-03-19', 10)]
  const later = await load(new Date('2027-04-20T12:00:00Z'))
  expect(later.days.filter((d) => d.views)).toEqual([...first.days, { date: '2027-03-19', views: 10 }])
  // The first time it reads 13 months of daily totals, after that only what is new.
  expect(asked[0] < '2026-02-01').toBe(true)
  expect(asked[1] > '2027-01-01').toBe(true)
})

it('views someone had elsewhere do not land on the account they join later', async () => {
  const tables = world()
  const load = (makers: string[], at: string) => loadViews(db(tables), 'owner', makers, 'starter', new Date(at))
  // Working for someone else: nothing counts here, and that is written down.
  tables.banner_stats = [day('owner', 'b1', '2027-04-10', 40_000), day('owner', 'b1', '2027-05-10', 40_000)]
  await load([], '2027-04-01T12:00:00Z')
  await load([], '2027-05-20T12:00:00Z')
  tables.banner_stats.push(day('owner', 'b1', '2027-05-21', 7))
  const { days } = await load(['owner'], '2027-05-21T12:00:00Z')
  expect(days.reduce((sum, d) => sum + d.views, 0)).toBe(7)
})
