import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { bannerMakers, loadUsage, usageViewer } from './plan-usage'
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
    view_usage_months: [],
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
  expect(usage.limit).toMatchObject({ included: 10_000, topupLeft: 25_000, status: 'fine' })
})

it('uses top-ups only for views past the monthly ones', async () => {
  const tables = world()
  tables.banner_stats.push(day('owner', 'b1', '2027-03-17', 14_460))
  const usage = await loadUsage(db(tables), 'owner', now)
  expect(usage.used).toBe(15_000)
  expect(usage.limit!.topupLeft).toBe(20_000)
  // The hourly job already moved 3,000 of them: the same views must not be taken twice.
  tables.view_accounts[0].topup_balance = 22_000
  tables.view_usage_months.push({ account_id: 'owner', month: '2027-03-01', allowance: 10_000, topup_used: 3_000, waived: 0, stops_at: null })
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
  expect(await who('admin')).toEqual({ access: 'view', accountId: 'owner', ownerName: 'Olive' })
  expect(await who('editor')).toMatchObject({ access: 'none' })
  expect(await who('removed')).toMatchObject({ access: 'owner', accountId: 'removed' })
})

it('someone who owns Pro for life has no limit on Business either, so nothing to top up', async () => {
  const tables = world()
  Object.assign(tables.User[0], { planTier: 'business', stripePaymentIntentId: 'pi_1' })
  tables.banner_stats.push(day('owner', 'b1', '2027-03-17', 2_000_000))
  expect(await loadUsage(db(tables), 'owner', now)).toMatchObject({ plan: 'business', ownsLifetime: true, limit: null, fix: null })
})

it('just after a cancelled plan, warns about the limit that comes next month', async () => {
  const tables = world()
  Object.assign(tables.User[0], { planTier: 'free', upgradedAt: null, subscriptionStatus: 'canceled' })
  tables.view_accounts = []
  tables.banner_stats.push(day('owner', 'b1', '2027-03-17', 5_560))
  tables.view_usage_months.push({ account_id: 'owner', month: '2027-03-01', allowance: 250_000, topup_used: 0, waived: 0, stops_at: null })
  const usage = await loadUsage(db(tables), 'owner', now)
  expect(usage).toMatchObject({ biggerThisMonth: true, limit: { included: 250_000, status: 'fine' } })
  expect(usage.fix).not.toBeNull()
  expect(usage.limit!.next).toEqual(usage.fix!.step)
})

it('an old Free account with notice gets the cheapest way on, and none when its views fit', async () => {
  const tables = world()
  Object.assign(tables.User[0], { planTier: 'free', createdAt: '2026-01-01', upgradedAt: null })
  tables.view_accounts = [{ account_id: 'owner', topup_balance: 0, limits_apply_from: '2027-05-01' }]
  expect(await loadUsage(db(tables), 'owner', now)).toMatchObject({ limitFrom: '2027-05-01', limit: null, fix: { step: { kind: 'topup' } } })
  tables.banner_stats = [day('owner', 'b1', '2027-03-10', 40)]
  expect(await loadUsage(db(tables), 'owner', now)).toMatchObject({ limitFrom: '2027-05-01', fix: null })
})

it('a cancelled plan carries the day it ends', async () => {
  const tables = world()
  Object.assign(tables.User[0], { subscriptionStatus: 'ending', subscriptionEndsAt: '2028-03-01T00:00:00' })
  expect((await loadUsage(db(tables), 'owner', now)).ends).toEqual({ on: '2028-03-01', then: 'free' })
})
