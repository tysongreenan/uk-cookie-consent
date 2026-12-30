import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { planFunctions } from '../scripts/pricing-demo-functions.mjs'
import { addDays } from './traffic-spike'
import { fakeSupabase } from './test-support/fake-supabase'

const world = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, session: null as any, sent: [] as any[], works: true }))
vi.mock('./email', () => ({ sendEmail: async (m: any) => (world.works && world.sent.push(m), world.works) }))
vi.mock('./admin-email', () => ({ notifyAdmins: async () => true }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => fakeSupabase(world.tables) }))
vi.mock('next-auth', () => ({ getServerSession: async () => world.session }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
import { GET as setting, PUT as change } from '../app/api/account/monthly-report/route'
import { GET as open, POST as turnOff } from '../app/api/monthly-report/off/route'
import { runUsageJob } from './usage-job'
import { reportOffLinks } from './report-link'

let now: Date
const run = () => runUsageJob(fakeSupabase(world.tables, { accounts_with_views: () => [], ...planFunctions(() => world.tables, () => now) }) as any, now)
const text = () => world.sent.at(-1)?.text as string

function account(id: string, planTier = 'business', more: Record<string, unknown> = {}) {
  world.tables.User.push({ id, email: `${id}@example.com`, name: 'Ann Lee', planTier, currentTeamId: null, createdAt: '2027-01-05', upgradedAt: '2027-01-05', stripePaymentIntentId: null, loyaltyUpgradeEligible: false, ...more })
}
/** `perDay` views on every day from `from` up to, not including, `to`. */
function banner(user: string, id: string, perDay: number, from: string, to: string, share = 0.4, name = id) {
  if (!world.tables.SimpleBanners.some((b) => b.id === id)) world.tables.SimpleBanners.push({ id, name, userId: user })
  for (let date = from; date < to; date = addDays(date, 1)) world.tables.banner_stats.push({ user_id: user, banner_id: id, date, impressions: perDay, accepts: Math.round(perDay * share), rejects: 0 })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-04-01T14:00:00Z') })
  vi.stubEnv('NEW_PRICING_FROM', '2027-01-01')
  vi.stubEnv('NEXTAUTH_SECRET', 'test-secret')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  now = new Date('2027-04-01T14:00:00Z')
  Object.assign(world, { sent: [], works: true, session: { user: { id: 'a' } } })
  world.tables = { User: [], Team: [], SimpleBanners: [], banner_stats: [], free_view_counts: [], view_accounts: [], view_periods: [], view_days: [], view_topups: [], plan_notices: [] }
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('what it says', () => {
  it('views, the change, who accepted, and the year', async () => {
    account('a')
    banner('a', 'Shop', 100, '2027-01-05', '2027-03-01', 0.5)
    banner('a', 'Shop', 100, '2027-03-01', '2027-04-01')
    await run()
    expect(world.sent.map((m) => [m.to, m.subject])).toEqual([['a@example.com', 'Your banner in March: 3,100 views']])
    expect(text().split('\n\n').slice(0, 5)).toEqual([
      'Hi Ann,',
      'Your banner had 3,100 views in March, 11% more than in February.',
      'People accepted 40% of the time, down from 50%.',
      "Your year so far: 8,600 of 12,000,000 views. At this pace that's enough until your year starts again on January 5, 2028.",
      'See your statistics: https://www.cookie-banner.ca/dashboard/analytics',
    ])
  })

  it('compares nothing when the month before was not a whole one', async () => {
    account('a')
    banner('a', 'Shop', 100, '2027-02-20', '2027-04-01')
    await run()
    expect(text()).toContain('Your banner had 3,100 views in March.\n')
    expect(text()).toContain('People accepted 40% of the time.\n')
    expect(text()).not.toContain('February')
  })

  it('lists five banners at most, busiest first, without the quiet ones', async () => {
    account('a')
    for (let i = 1; i <= 7; i++) banner('a', `Site ${i}`, i * 10, '2027-01-05', '2027-04-01')
    banner('a', 'Quiet', 0, '2027-01-05', '2027-04-01')
    await run()
    expect(text().match(/^Site \d/gm)).toEqual(['Site 7', 'Site 6', 'Site 5', 'Site 4', 'Site 3'])
    expect(text()).toContain('Your banners had 8,680 views in March')
    expect(text()).toContain('And 2 more banners, on your statistics page.')
  })

  it('leaves the list out when a new member brought views the total never had', async () => {
    account('a', 'business', { currentTeamId: 't' })
    world.tables.Team.push({ id: 't', owner_id: 'a' })
    banner('a', 'Shop', 100, '2027-01-05', '2027-04-01')
    // Written down before the member joined.
    for (let day = '2027-01-05'; day < '2027-03-31'; day = addDays(day, 1)) world.tables.view_days.push({ account_id: 'a', day, views: 100 })
    account('m', 'free', { currentTeamId: 't' })
    banner('m', 'Blog', 500, '2027-01-05', '2027-04-01')
    await run()
    expect(text()).not.toContain('Blog:')
    expect(text()).not.toContain('Shop:')
  })

  it('says "about" for a busy banner, and leaves a bot flood out of views and share alike', async () => {
    account('a', 'business_max')
    banner('a', 'Shop', 10_000, '2027-01-05', '2027-04-01')
    Object.assign(world.tables.banner_stats.find((r) => r.date === '2027-03-20')!, { impressions: 9_000_000 })
    await run()
    expect(text()).toContain('Your banner had about 310,000 views in March')
    expect(text()).toContain('People accepted 40% of the time.')
  })

  it('no limit for lifetime owners: this calendar year instead, January included', async () => {
    account('a', 'business', { stripePaymentIntentId: 'pi_1' })
    banner('a', 'Shop', 100, '2027-01-05', '2027-04-01')
    await run()
    expect(text()).toContain('That makes 8,600 views so far in 2027.')
    banner('a', 'Shop', 100, '2027-04-01', '2028-01-01')
    now = new Date('2028-01-01T14:00:00Z')
    await run()
    expect(text()).toContain('That makes 36,100 views in 2027.')
  })

  it('a year that is used up, or that just started again', async () => {
    account('a')
    banner('a', 'Shop', 200_000, '2027-01-05', '2027-04-01')
    await run()
    expect(text()).toContain('Your 12,000,000 views for the year are used up. Your banner stays on.')
    account('b', 'business', { upgradedAt: '2027-01-05' })
    world.tables.view_accounts.push({ account_id: 'b', topup_balance: 0, year_anchor: '2026-04-01' })
    banner('b', 'Blog', 100, '2027-01-05', '2027-04-01')
    await run()
    expect(text()).toContain('A new year of views started on April 1: 12,000,000 for the year.')
  })

  it('a name someone typed cannot add lines or markup', async () => {
    account('a')
    banner('a', 'x', 10, '2027-01-05', '2027-04-01', 0.4, '<img src=x>\n\nPay here')
    banner('a', 'y', 10, '2027-01-05', '2027-04-01')
    await run()
    expect(text()).toContain('<img src=x> Pay here: 310 views')
    expect(world.sent[0].html).not.toContain('<img')
  })
})

describe('a month without views', () => {
  it('is worth one email, not one every month', async () => {
    account('a')
    banner('a', 'Shop', 100, '2027-01-05', '2027-03-01')
    await run()
    expect(world.sent[0].subject).toBe('Your banner had no views in March')
    expect(text()).toContain('In February there were 2,800 views.')
    now = new Date('2027-05-01T14:00:00Z')
    await run()
    expect(world.sent).toHaveLength(1)
  })
  it('in the first month asks to check the code; without a banner there is no email', async () => {
    account('a', 'business', { upgradedAt: '2027-03-12' })
    world.tables.SimpleBanners.push({ id: 'b', name: 'Shop', userId: 'a' })
    account('b', 'business', { upgradedAt: '2027-03-12' })
    await run()
    expect(world.sent.map((m) => m.to)).toEqual(['a@example.com'])
    expect(text()).toContain('check that our line of code is on your site')
  })
})

describe('who gets it, and when', () => {
  beforeEach(() => {
    account('a')
    banner('a', 'Shop', 100, '2027-01-05', '2027-06-01')
  })

  it('once per month, also when the job runs twice at once', async () => {
    await Promise.all([run(), run()])
    now = new Date('2027-04-02T14:00:00Z')
    await run()
    expect(world.sent).toHaveLength(1)
    now = new Date('2027-05-01T14:00:00Z')
    await run()
    expect(world.sent.map((m) => m.subject)).toEqual(['Your banner in March: 3,100 views', 'Your banner in April: 3,000 views'])
  })

  it('only in the first week, and not in the night the month ends', async () => {
    for (const time of ['2027-04-01T00:41:00Z', '2027-04-08T00:41:00Z', '2027-04-20T14:00:00Z']) {
      now = new Date(time)
      await run()
    }
    expect(world.sent).toEqual([])
    now = new Date('2027-04-07T23:41:00Z')
    await run()
    expect(world.sent).toHaveLength(1)
  })

  it('tries again next hour when it did not leave', async () => {
    world.works = false
    expect(await run()).toMatchObject({ sent: 0, failed: 1 })
    world.works = true
    expect(await run()).toMatchObject({ sent: 1, failed: 0 })
  })

  it('not for other plans, someone who left Business, someone who bought it this month, or with the new pricing off', async () => {
    world.tables.User[0].planTier = 'pro_annual'
    await run()
    Object.assign(world.tables.User[0], { planTier: 'business', upgradedAt: '2027-04-01T09:00:00' })
    await run()
    world.tables.User[0].upgradedAt = '2027-01-05'
    vi.stubEnv('NEW_PRICING_FROM', '')
    await run()
    expect(world.sent).toEqual([])
  })

  it('trouble finding out who gets one is reported and stops nothing else', async () => {
    const db = fakeSupabase(world.tables, { accounts_with_views: () => [], ...planFunctions(() => world.tables, () => now) })
    const broken = { ...db, from: (table: string) => { if (table === 'plan_notices') throw new Error('down'); return db.from(table) } }
    expect(await runUsageJob(broken as any, now)).toMatchObject({ failed: 1 })
  })
})

describe('turning it off', () => {
  const put = (on: unknown) => change(new Request('http://x', { method: 'PUT', body: JSON.stringify({ on }) }))
  const link = (id = 'a') => reportOffLinks(id).oneClick
  const post = (url: string, body = '') => turnOff(new NextRequest(url, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }))
  const isOff = () => Boolean(world.tables.view_accounts.find((r) => r.account_id === 'a')?.monthly_report_off_at)
  beforeEach(() => {
    account('a')
    banner('a', 'Shop', 100, '2027-01-05', '2027-04-01')
  })

  it('from the email, signed out: only a POST does it, and it stays off', async () => {
    await run()
    expect(text()).toContain(`Turn it off: ${reportOffLinks('a').page}`)
    expect(world.sent[0].headers['List-Unsubscribe']).toBe(`<${link()}>`)
    const opened = open(new NextRequest(link()))
    expect([opened.status, opened.headers.get('location')?.startsWith('/monthly-report?a=a&s=')]).toEqual([303, true])
    expect(isOff()).toBe(false)
    expect((await post(link())).status).toBe(303)
    expect(isOff()).toBe(true)
    // Leaves Business, comes back.
    world.tables.User[0].planTier = 'free'
    world.tables.User[0].planTier = 'business_max'
    now = new Date('2027-05-01T14:00:00Z')
    await run()
    expect(world.sent).toHaveLength(1)
  })

  it('answers a mail program without a redirect', async () => {
    const response = await post(link(), 'List-Unsubscribe=One-Click')
    expect([response.status, isOff()]).toEqual([200, true])
  })

  it('does nothing for a link that is not ours, or made for someone else', async () => {
    const forged = link('b').replace('a=b', 'a=a')
    for (const url of [forged, link().slice(0, -1), 'http://x/api/monthly-report/off?a=a', 'http://x/api/monthly-report/off?a=a&s=' + '0'.repeat(64)]) {
      expect((await post(url, 'List-Unsubscribe=One-Click')).status).toBe(400)
    }
    expect(isOff()).toBe(false)
  })

  it('in Settings, for your own account only, and back on', async () => {
    expect(await (await setting()).json()).toEqual({ included: true, on: true })
    expect(await (await put(false)).json()).toEqual({ included: true, on: false })
    await run()
    expect(world.sent).toEqual([])
    expect((await put(true)).status).toBe(200)
    await run()
    expect(world.sent).toHaveLength(1)
    expect((await put('yes')).status).toBe(400)
    world.tables.User[0].planTier = 'free'
    expect((await put(true)).status).toBe(403)
    world.session = null
    expect((await put(false)).status).toBe(401)
    vi.stubEnv('NEW_PRICING_FROM', '')
    expect((await setting()).status).toBe(404)
    expect((await post(link())).status).toBe(404)
  })
})
