import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { planFunctions } from '../scripts/pricing-demo-functions.mjs'
import { PLAN_SETTINGS, formatViews, priceWords } from './plan-settings'
import { addDays } from './traffic-spike'
import { fakeSupabase } from './test-support/fake-supabase'

const world = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, sent: [] as any[], works: true, refuses: '', broken: false }))
vi.mock('./email', () => ({ sendEmail: async (m: any) => {
  const leaves = world.works && !(world.refuses && m.to.startsWith(world.refuses))
  if (leaves) world.sent.push(m)
  return leaves
} }))
vi.mock('./admin-email', () => ({ notifyAdmins: async () => true }))
vi.mock('./banner-cache', () => ({ invalidateBannerCache: async () => {} }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => fakeSupabase(world.tables) }))
import { GET as open, POST as unsubscribe } from '../app/api/unsubscribe/route'
import { MAX_TRAFFIC_CHECKS, runUsageJob } from './usage-job'
import { offersOffLinks, reportOffLinks } from './report-link'
import { trafficProgress } from './traffic-check'

const free = PLAN_SETTINGS.free.monthlyViews
const FIRST = '2027-03-02'
let now: Date
/** The hourly job, told about every account with a banner. */
const run = (at = '2027-03-10T14:00:00Z') => {
  now = new Date(at)
  vi.setSystemTime(now)
  const list = world.tables.User.filter((u) => u.listed !== false).map((u) => ({
    account_id: u.id, views: world.tables.banner_stats.filter((s) => s.user_id === u.id && s.date >= '2027-03-01').reduce((n, s) => n + s.impressions, 0),
    plan_tier: u.planTier, email: u.email, name: u.name, created_at: u.createdAt, upgraded_at: u.upgradedAt, subscription_ends_at: null,
    has_subscription: Boolean(u.stripeSubscriptionId), owns_lifetime: Boolean(u.stripePaymentIntentId || u.loyaltyUpgradeEligible), limits_apply_from: u.limitFrom ?? null, last_settled: null,
  }))
  const db = fakeSupabase(world.tables, { accounts_with_views: () => list, ...planFunctions(() => world.tables, () => now) })
  // The first look at the notices is the one for this check.
  let looks = 0
  const from = (table: string) => { if (world.broken && table === 'plan_notices' && !looks++) throw new Error('down'); return db.from(table) }
  return runUsageJob({ ...db, from } as any, now)
}
const user = (id: string, more: Record<string, unknown> = {}) =>
  world.tables.User.push({ id, email: `${id}@example.com`, name: 'Ann Lee', planTier: 'free', currentTeamId: null, createdAt: '2027-02-20', upgradedAt: null, stripeSubscriptionId: null, stripePaymentIntentId: null, loyaltyUpgradeEligible: false, ...more })
/** Views per day from `from` on. */
function banner(owner: string, perDay: number[], { from = FIRST, share = 0.4, id = `b-${owner}` } = {}) {
  world.tables.SimpleBanners.push({ id, name: 'Shop', userId: owner })
  perDay.forEach((views, i) => views && world.tables.banner_stats.push({ user_id: owner, banner_id: id, date: addDays(from, i), impressions: views, accepts: Math.round(views * share), rejects: 0 }))
}
const days = (views: number, count = 9) => Array<number>(count).fill(views)
const subjects = () => world.sent.map((m) => m.subject)
const text = () => world.sent.at(-1)?.text as string

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.stubEnv('NEW_PRICING_FROM', '2027-01-01')
  vi.stubEnv('TRAFFIC_CHECK_FROM', '2027-03-01')
  vi.stubEnv('BUSINESS_ADDRESS', '1 Example Street')
  vi.stubEnv('NEXTAUTH_SECRET', 'test-secret')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  Object.assign(world, { sent: [], works: true, refuses: '', broken: false })
  world.tables = { User: [], Team: [], SimpleBanners: [], banner_stats: [], free_view_counts: [], view_accounts: [], view_periods: [], view_days: [], view_topups: [], plan_notices: [] }
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('the switch', () => {
  it.each(['', 'yes', '2027-04-01'])('%j sends nothing, whatever else is ready', async (value) => {
    vi.stubEnv('TRAFFIC_CHECK_FROM', value)
    user('a')
    banner('a', days(20))
    expect(await run()).toMatchObject({ sent: 0, failed: 0 })
    expect(world.tables.plan_notices).toEqual([])
  })

  it('needs our mailing address, and says so', async () => {
    vi.stubEnv('BUSINESS_ADDRESS', '')
    user('a')
    banner('a', days(20))
    expect(await run()).toMatchObject({ sent: 0, failed: 1 })
  })
})

describe('when it goes out', () => {
  beforeEach(() => user('a'))

  it('after seven whole days, not counting the day of the first view, and once ever', async () => {
    banner('a', [200, ...days(20, 30)])
    await run('2027-03-09T14:00:00Z')
    expect(world.sent).toEqual([])
    await run('2027-03-10T13:00:00Z')
    expect(world.sent).toEqual([])
    await run('2027-03-10T14:00:00Z')
    await run('2027-03-10T15:00:00Z')
    await run('2027-03-20T14:00:00Z')
    expect(world.sent).toHaveLength(1)
    expect(text()).toContain('shown 140 times from March 3 to March 9.')
    expect(text()).toContain('about 600 views a month')
  })

  it('tries again when it did not leave', async () => {
    banner('a', days(20))
    world.works = false
    expect(await run()).toMatchObject({ failed: 1 })
    world.works = true
    await run('2027-03-10T15:00:00Z')
    expect(world.sent).toHaveLength(1)
  })

  it('a try-out on a test site is not the start: the week begins when real views do', async () => {
    banner('a', [3, 0, 0, 0, 0, 50, ...days(30, 7)])
    await run()
    expect(world.sent).toEqual([])
    await run('2027-03-15T14:00:00Z')
    expect(text()).toContain('shown 210 times from March 8 to March 14.')
  })

  it('a closed weekend is fine, a handful of views is not', async () => {
    user('b')
    banner('a', [20, 20, 20, 20, 0, 0, 20, 20])
    banner('b', days(1))
    await run()
    expect(world.sent.map((m) => m.to)).toEqual(['a@example.com'])
  })

  it('not weeks later, out of the blue', async () => {
    banner('a', days(20, 40))
    await run('2027-03-30T14:00:00Z')
    expect(world.sent).toEqual([])
  })

  it('five that cannot be delivered do not hold up the sixth', async () => {
    for (let i = 0; i < MAX_TRAFFIC_CHECKS; i++) { user(`bad${i}`); banner(`bad${i}`, days(20)) }
    user('good', { createdAt: '2027-01-02' })
    banner('good', days(20))
    world.refuses = 'bad'
    expect(await run()).toMatchObject({ sent: 1, failed: MAX_TRAFFIC_CHECKS })
    expect(world.sent.map((m) => m.to)).toEqual(['good@example.com'])
  })

  it('a few at a time, the rest next hour', async () => {
    for (let i = 0; i < MAX_TRAFFIC_CHECKS + 2; i++) { user(`u${i}`); banner(`u${i}`, days(20)) }
    await run()
    expect(world.sent).toHaveLength(MAX_TRAFFIC_CHECKS)
    await run('2027-03-10T15:00:00Z')
    expect(world.sent).toHaveLength(MAX_TRAFFIC_CHECKS + 2)
  })
})

describe('who never gets it', () => {
  it.each([
    ['pays', { planTier: 'starter', upgradedAt: '2027-03-01' }],
    ['owns Pro for life', { stripePaymentIntentId: 'pi_1' }],
    ['owns Pro for life, plan intact', { planTier: 'pro_lifetime', stripePaymentIntentId: 'pi_1' }],
    ['paid before and left', { upgradedAt: '2026-05-01' }],
    ['has no address', { email: null }],
  ])('someone who %s', async (_, more) => {
    user('a', more)
    banner('a', days(20))
    await run()
    expect(subjects().filter((s) => s.includes('traffic check'))).toEqual([])
  })

  it('someone whose banner had views before the switch day', async () => {
    user('a')
    user('b')
    banner('a', days(20, 12), { from: '2027-02-27' })
    banner('b', days(20))
    world.tables.free_view_counts.push({ user_id: 'b', banner_id: 'b-b', month: '2026-12-01', views: 40 })
    await run()
    expect(world.sent).toEqual([])
  })

  it('someone who turned off the monthly report', async () => {
    user('a')
    banner('a', days(20))
    world.tables.view_accounts.push({ account_id: 'a', topup_balance: 0, monthly_report_off_at: '2027-02-01' })
    await run()
    expect(world.sent).toEqual([])
  })
})

it('a workspace: its owner hears, with the views of everyone in it', async () => {
  world.tables.Team.push({ id: 't', owner_id: 'boss' })
  user('boss', { currentTeamId: 't' })
  user('member', { currentTeamId: 't', listed: false })
  banner('boss', days(10))
  banner('member', days(10))
  await run()
  expect(world.sent.map((m) => m.to)).toEqual(['boss@example.com'])
  expect(text()).toContain('shown 140 times')
})

describe('never two emails about views in a day', () => {
  beforeEach(() => user('a', { createdAt: '2027-03-01' }))

  it('a notice about the limit goes first, the check a day later', async () => {
    banner('a', days((free * 0.9) / 9))
    await run()
    expect(subjects()).toEqual(["You've used 90% of your views"])
    await run('2027-03-10T15:00:00Z')
    expect(world.sent).toHaveLength(1)
    await run('2027-03-11T15:00:00Z')
    expect(subjects()[1]).toContain('traffic check')
  })

  it('and the other way round', async () => {
    banner('a', days((free * 0.7) / 9))
    await run()
    expect(subjects()[0]).toContain('traffic check')
    world.tables.banner_stats.push({ user_id: 'a', banner_id: 'b-a', date: '2027-03-11', impressions: free * 0.2, accepts: 50, rejects: 0 })
    await run('2027-03-11T13:00:00Z')
    expect(world.sent).toHaveLength(1)
    await run('2027-03-11T15:00:00Z')
    expect(subjects()[1]).toBe("You've used 90% of your views")
  })

  it('trouble with the check never holds up a notice about the limit', async () => {
    banner('a', days((free * 0.9) / 9))
    world.broken = true
    expect(await run()).toMatchObject({ sent: 1, failed: 1 })
    expect(subjects()).toEqual(["You've used 90% of your views"])
  })

  it('waits while the banner is off', async () => {
    banner('a', days(20))
    world.tables.view_periods.push({ account_id: 'a', kind: 'month', starts_on: '2027-03-01', ends_on: '2027-04-01', stops_at: '2027-03-10T20:00:00Z' })
    await run()
    expect(world.sent).toEqual([])
  })
})

describe('what it says', () => {
  // Had their notice about the limit, so that isn't what goes out today.
  beforeEach(() => user('a', { createdAt: '2026-06-01', limitFrom: '2027-05-01' }))
  const say = async (perDay: number[], share?: number) => {
    banner('a', perDay, { share })
    await run()
    return text()
  }

  it('Free fits: nothing to buy', async () => {
    const said = await say(days(20))
    expect(said).toContain("The Free plan fits. It includes 1,000 views a month, so there's nothing to buy.")
    expect(said).not.toContain('$')
  })

  it('the plan that fits, with its prices from the settings', async () => {
    const said = await say(days(5000))
    expect(said).toContain(`The Pro plan fits. It includes ${formatViews(PLAN_SETTINGS.pro_annual.monthlyViews)} views a month and costs ${priceWords('pro_annual', 'month')}, or ${priceWords('pro_annual', 'year')}.`)
    expect(said).not.toContain('cheaper')
  })

  it('says so when a smaller plan with extra views costs less', async () => {
    const said = await say(days(100))
    expect(said).toContain('The Starter plan fits.')
    expect(said).toContain("There's a cheaper way: stay on Free and add views when you run low. $5 adds 10,000. At this pace that's about $15 for a year.")
  })

  it('a bot day is left out of the number and of the plan', async () => {
    banner('a', days(20))
    Object.assign(world.tables.banner_stats[4], { impressions: 9000, accepts: 9 })
    await run()
    expect(text()).toContain("One of those days doesn't look real. On March 6 the views jumped, but accepts and declines didn't. About 8,980 views were probably bots, so we left them out.")
    expect(text()).toContain('about 600 views a month')
    expect(text()).toContain('The Free plan fits.')
  })

  it('a real busy day counts', async () => {
    banner('a', days(20))
    Object.assign(world.tables.banner_stats[4], { impressions: 9000, accepts: 3000 })
    await run()
    expect(text()).not.toContain('bots')
    expect(text()).toContain('The Pro plan fits.')
  })

  it('a flood on most days still leaves no number', async () => {
    await say([20, 20, 20, 20, 5000, 5000, 5000, 5000, 5000], 0.002)
    expect(subjects()).toEqual(['Your 7-day traffic check: mostly bots'])
  })

  it('closing the banner is something people do too', async () => {
    banner('a', days(5000), { share: 0 })
    world.tables.banner_stats.forEach((s) => (s.dismisses = 900))
    await run()
    expect(text()).toContain('The Pro plan fits.')
  })

  it('all bots: no number and no plan', async () => {
    const said = await say(days(5000), 0.001)
    expect(subjects()).toEqual(['Your 7-day traffic check: mostly bots'])
    expect(said).toContain("Please don't pick a bigger plan because of this number.")
    expect(said).not.toContain('a month.')
  })
})

describe('in the dashboard', () => {
  const progress = (at: string) => {
    vi.setSystemTime(new Date(at))
    return trafficProgress(fakeSupabase(world.tables) as any, 'a')
  }
  beforeEach(() => { user('a'); banner('a', [5, ...days(20)]) })

  it('counts the days and views of the week, until it is over', async () => {
    expect(await progress('2027-03-02T09:00:00Z')).toEqual({ day: 0, views: 0 })
    expect(await progress('2027-03-05T09:00:00Z')).toEqual({ day: 3, views: 60 })
    expect(await progress('2027-03-09T23:00:00Z')).toEqual({ day: 7, views: 140 })
    expect(await progress('2027-03-10T01:00:00Z')).toBeNull()
  })

  it('is not there without the switch, or when no email will follow', async () => {
    world.tables.User[0].planTier = 'starter'
    expect(await progress('2027-03-05T09:00:00Z')).toBeNull()
    world.tables.User[0].planTier = 'free'
    world.tables.plan_notices.push({ account_id: 'a', kind: 'unsubscribed', period: 'offers', sent_at: '2027-03-04' })
    expect(await progress('2027-03-05T09:00:00Z')).toBeNull()
    world.tables.plan_notices = []
    vi.stubEnv('TRAFFIC_CHECK_FROM', '')
    expect(await progress('2027-03-05T09:00:00Z')).toBeNull()
  })
})

describe('unsubscribing', () => {
  const post = (url: string, body = '') => unsubscribe(new NextRequest(url, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }))
  const link = () => offersOffLinks('a').oneClick
  const stopped = () => world.tables.plan_notices.some((n) => n.kind === 'unsubscribed')
  beforeEach(() => { user('a'); banner('a', days(20)) })

  it('is in the email, for people and for mail programs', async () => {
    await run()
    expect(text()).toContain(`Don't want emails like this? Unsubscribe: ${offersOffLinks('a').page}`)
    expect(text()).toContain('Cookie Banner, 1 Example Street')
    expect(world.sent[0].headers).toEqual({ 'List-Unsubscribe': `<${link()}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' })
  })

  it('only a POST does it, with every switch off too, and then no check comes', async () => {
    vi.stubEnv('TRAFFIC_CHECK_FROM', '')
    vi.stubEnv('NEW_PRICING_FROM', '')
    expect(open(new NextRequest(link())).headers.get('location')).toMatch(/^\/unsubscribe\?a=a&s=/)
    expect(stopped()).toBe(false)
    expect((await post(link())).status).toBe(303)
    expect(stopped()).toBe(true)
    expect((await post(link(), 'List-Unsubscribe=One-Click')).status).toBe(200)
    vi.stubEnv('NEW_PRICING_FROM', '2027-01-01')
    vi.stubEnv('TRAFFIC_CHECK_FROM', '2027-03-01')
    await run()
    expect(world.sent).toEqual([])
  })

  it('does nothing for a made-up link, or the one from the monthly report', async () => {
    const report = new URL(reportOffLinks('a').oneClick).search
    for (const url of [link().slice(0, -1), link().replace('a=a', 'a=b'), `http://x/api/unsubscribe${report}`]) {
      expect((await post(url, 'List-Unsubscribe=One-Click')).status).toBe(400)
    }
    expect(stopped()).toBe(false)
  })
})
