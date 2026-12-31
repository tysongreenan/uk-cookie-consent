import bcrypt from 'bcryptjs'
import { renewal } from './pricing-demo-stripe.mjs'

/** Made-up accounts for scripts/pricing-demo.mjs, one per state worth looking at. */
export const accounts = []
/** Accounts that joined longer ago than this are from before the new pricing. */
export const SWITCHED_ON_DAYS_AGO = 320
/** Moves to a smaller plan, or to paying by the month, that wait for the end of the year. */
export const waiting = []
export const tables = { User: [], Team: [], TeamMember: [], SimpleBanners: [], banner_stats: [], free_view_counts: [], view_accounts: [], view_periods: [], view_days: [], view_topups: [], Payment: [], consent_records: [] }

const DAY = 86_400_000
const now = new Date()
/** The password of the account that has one, for signing in while buying. */
export const DEMO_PASSWORD = 'Demo1234'
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const day = (ago) => new Date(now.getTime() - ago * DAY).toISOString().slice(0, 10)
const month = `${now.toISOString().slice(0, 7)}-01`
const nextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString().slice(0, 10)
const yearAfter = (iso) => `${Number(iso.slice(0, 4)) + 1}${iso.slice(4, 10)}`
const dayOfMonth = now.getUTCDate()
/** The billing month they are in now, for someone who pays by the month since `joined`. */
function billingMonth(joined) {
  let n = 0
  while (renewal(joined, 'month', n + 1) <= now) n++
  return [n, n + 1].map((i) => new Date(renewal(joined, 'month', i)).toISOString())
}
/** Real sites are quieter on some days. Same shape every run. */
const wobble = [1.1, 1.05, 0.95, 1.15, 1, 0.8, 0.95]

/** Paid plans have a subscription in the pretend Stripe. */
const paying = (n, planTier) => ({
  stripeCustomerId: planTier === 'free' ? null : `cus_demo${n}`,
  stripeSubscriptionId: ['free', 'pro_lifetime'].includes(planTier) ? null : `sub_demo${n}`,
  stripePaymentIntentId: planTier === 'pro_lifetime' ? `pi_demo${n}` : null,
})

/** The least a banner needs, so banner.js answers like it does for a real one. */
const bannerConfig = {
  position: 'bottom', theme: 'light', compliance: {},
  colors: { background: '#ffffff', text: '#111111', button: '#0E768C', buttonText: '#ffffff', link: '#0E768C' },
  text: { title: 'We use cookies', message: 'This website uses cookies.', acceptButton: 'Accept', rejectButton: 'Decline', preferencesButton: 'Preferences' },
  behavior: { autoShow: true, showPreferences: true, cookieExpiry: 365 },
  branding: { logo: { enabled: false, url: '' }, privacyPolicy: { url: '', text: '' }, footerLink: { enabled: true, text: 'Cookie Settings', position: 'floating', floatingPosition: 'bottom-left', style: 'floating' } },
  layout: { width: 'full', borderRadius: 8, padding: 20, margin: 20, shadow: 'medium', animation: 'fade' },
  scripts: { strictlyNecessary: [], functionality: [], trackingPerformance: [], targetingAdvertising: [] },
  advanced: { googleConsentMode: true, customCSS: '', customJS: '' },
}

/**
 * `used` is this month's total; earlier months follow from it. Or `daily` views a day all along, with
 * `busy` as [from days ago, to days ago, times]. `banners` are [name, share of the views].
 * `row` is what the database noted for the period they are in now. `monthly`: paid by the month.
 */
function add(n, label, planTier, { used = 0, banners = [['Main website', 1]], joinedAgo = 40, daily, busy = [0, 0, 1], since = daily ? joinedAgo + 1 : 150, topup, row, limitsFrom, freeFrom, monthly = false, topups = [], ...user } = {}) {
  const id = uuid(n)
  accounts.push({ id, label })
  const joined = new Date(now.getTime() - joinedAgo * DAY).toISOString()
  const [monthStart, monthEnds] = monthly ? billingMonth(joined) : []
  if (monthly) user = { billingCycle: 'monthly', subscriptionStatus: 'active', subscriptionEndsAt: monthEnds, ...user }
  tables.User.push({ id, name: `Demo ${n}`, email: `demo${n}@example.com`, password: null, planTier, currentTeamId: null, hasConsentBanner: true, createdAt: joined, upgradedAt: planTier === 'free' ? null : joined, ...paying(n, planTier), ...user })
  banners.forEach(([name, share], i) => {
    const bannerId = uuid(n * 100 + i + 1)
    tables.SimpleBanners.push({ id: bannerId, userId: id, name, isActive: true, config: bannerConfig, createdAt: joined, updatedAt: joined })
    const push = (ago, views) => tables.banner_stats.push({ user_id: id, banner_id: bannerId, date: day(ago), impressions: views, accepts: Math.round(views * 0.4), rejects: Math.round(views * 0.2) })
    if (daily) {
      for (let ago = 0; ago < since; ago++) push(ago, Math.round(daily * share * wobble[ago % 7] * (ago >= busy[0] && ago < busy[1] ? busy[2] : 1)))
      return
    }
    if (!used) return
    const weights = Array.from({ length: dayOfMonth }, (_, d) => wobble[d % 7])
    const perWeight = (used * share) / weights.reduce((a, b) => a + b, 0)
    for (let ago = 0; ago < since; ago++) {
      const fade = ago < dayOfMonth ? 1 : 1 - (ago / since) * 0.6
      const views = Math.round(perWeight * wobble[(dayOfMonth - 1 - ago + 700) % 7] * fade)
      push(ago, views)
    }
  })
  const paid = !['free', 'pro_lifetime'].includes(planTier)
  tables.view_accounts.push({ account_id: id, topup_balance: topup || 0, limits_apply_from: limitsFrom || null, year_anchor: paid ? joined.slice(0, 10) : null, free_from: freeFrom || null })
  if (row) {
    const period = monthly ? { kind: 'year', starts_on: monthStart.slice(0, 10), ends_on: monthEnds.slice(0, 10) } : paid ? { kind: 'year', starts_on: joined.slice(0, 10), ends_on: yearAfter(joined) } : { kind: 'month', starts_on: month, ends_on: nextMonth }
    tables.view_periods.push({ account_id: id, ...period, plan_views: 1000, allowance: 1000, topup_used: 0, waived: 0, ran_out_at: null, stops_at: null, ...row })
  }
  topups.forEach(([ago, views, back = 0], i) => tables.view_topups.push({ id: uuid(n * 1000 + i), account_id: id, stripe_session_id: `cs_demo_${n}_${i}`, views, amount_cents: 500, currency: 'usd', views_taken_back: back, created_at: new Date(now.getTime() - ago * DAY).toISOString() }))
  return id
}
function team(n, ownerId, name, members) {
  const id = uuid(n)
  tables.Team.push({ id, name, owner_id: ownerId, created_at: now.toISOString() })
  for (const [userId, role] of [[ownerId, 'owner'], ...members]) {
    tables.TeamMember.push({ id: `${id}-${userId}`, team_id: id, user_id: userId, role, joined_at: now.toISOString(), created_at: now.toISOString() })
    tables.User.find((u) => u.id === userId).currentTeamId = id
  }
}
// Late in a month the deadline would fall after the reset, so keep it inside the month.
const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1) - 3_600_000).toISOString()
const at = (days) => new Date(now.getTime() + days * DAY).toISOString()

add(1, 'Free, just started, no views yet', 'free')
add(2, 'Free, plenty left', 'free', { used: 310 })
add(3, 'Free, nearly used up', 'free', { used: 870 })
add(4, 'Free, used up, banner about to stop', 'free', { used: 1340, row: { ran_out_at: at(-3), stops_at: at(4) < monthEnd ? at(4) : monthEnd } })
add(5, 'Free, banner stopped', 'free', { used: 2150, row: { ran_out_at: at(-9), stops_at: at(-2) } })
add(6, 'Free, used up but has added views', 'free', { used: 3400, stripeCustomerId: 'cus_demo6', topup: 7600, row: { topup_used: 2400 }, topups: [[12, 10_000]] })
add(7, 'Free, from before the new pricing, notice sent', 'free', { used: 4200, joinedAgo: 400, limitsFrom: at(33).slice(0, 7) + '-01' })
add(8, 'Starter', 'starter', { used: 6100 })
add(9, 'Starter, used up its year, Pro would be cheaper', 'starter', { daily: 1250, joinedAgo: 118, topups: [[80, 25_000, 25_000], [40, 25_000]], row: { plan_views: 120_000, allowance: 120_000, topup_used: 25_000, ran_out_at: at(-2) } })
add(10, 'Pro, four banners', 'pro_annual', { used: 92_400, banners: [['Main website', 0.62], ['Online shop', 0.25], ['A very long banner name that somebody typed for the holiday campaign landing page 2026', 0.13], ['Careers page', 0]] })
add(23, 'Pro, had a very busy month but fine for the year', 'pro_annual', { daily: 6300, joinedAgo: 290, busy: [110, 140, 3.2] })
add(24, 'Pro, near its yearly total', 'pro_annual', { daily: 10_300, joinedAgo: 250 })
add(11, 'Pro, over its yearly total', 'pro_annual', { daily: 10_900, joinedAgo: 300, row: { plan_views: 3_000_000, allowance: 3_000_000, ran_out_at: at(-20) } })
add(26, 'Moved up from Starter to Pro partway through the year', 'pro_annual', { daily: 780, joinedAgo: 200, busy: [0, 60, 7], row: { plan_views: 3_000_000, allowance: 120_000 + Math.round((2_880_000 * 225) / 365) } })
add(12, 'Business, 1 million views', 'business', { used: 640_000, banners: [['Store', 0.8], ['Blog', 0.2]] })
add(13, 'Business, 6 million views', 'business_max', { used: 5_120_000, topups: [[30, 750_000]], topup: 750_000 })
add(14, 'Yearly Pro from before, no notice yet', 'pro_annual', { used: 410_000, joinedAgo: 400 })
add(27, 'Yearly Pro from before, notice sent, limit starts when it renews', 'pro_annual', { daily: 13_000, joinedAgo: 332, limitsFrom: day(-33) })
add(15, 'Lifetime customer', 'pro_lifetime', { used: 73_000, joinedAgo: 400 })
add(19, 'Lifetime customer who added yearly Pro', 'pro_annual', { used: 310_000, stripePaymentIntentId: 'pi_demo19' })
add(20, 'Pro, cancelled, runs until the end of its year', 'pro_annual', { used: 6100, subscriptionStatus: 'ending', subscriptionEndsAt: at(325) })
add(21, 'Free, a cancelled Pro plan ended this month', 'free', { used: 3900, stripeCustomerId: 'cus_demo21', subscriptionStatus: 'canceled', freeFrom: day(Math.min(6, dayOfMonth - 1)) })
add(22, 'Lifetime customer who moved up to Business', 'business', { used: 1_310_000, stripePaymentIntentId: 'pi_demo22' })
add(37, 'Pro, paid by the month', 'pro_annual', { daily: 5200, joinedAgo: 75, monthly: true })
add(38, 'Starter, paid by the month, used up this month', 'starter', { daily: 1900, joinedAgo: 75, monthly: true, row: { plan_views: 10_000, allowance: 10_000, ran_out_at: at(-2) } })
add(39, `Free, can also sign in while buying: demo39@example.com, ${DEMO_PASSWORD}`, 'free', { banners: [], password: bcrypt.hashSync(DEMO_PASSWORD, 4) })
add(40, `Pro, the same: demo40@example.com, ${DEMO_PASSWORD}`, 'pro_annual', { used: 9000, password: bcrypt.hashSync(DEMO_PASSWORD, 4) })
// For the monthly report: seven banners, a banner that stopped being shown, and a first month.
add(34, 'Business, seven banners, a year in', 'business', { daily: 21_000, joinedAgo: 300, busy: [0, 75, 1.15], banners: [['Main store', 0.45], ['Outlet', 0.2], ['A very long banner name that somebody typed for the holiday campaign landing page 2026', 0.12], ['Blog', 0.1], ['Help center', 0.08], ['Careers', 0.03], ['Press', 0.02]] })
add(35, 'Business, banner not shown last month', 'business_max', { daily: 9000, joinedAgo: 200, busy: [0, dayOfMonth + 31, 0] })
add(36, 'Business, first month, nothing to compare yet', 'business', { daily: 14_000, joinedAgo: dayOfMonth + 17 })
// Billing: a payment that failed, a move that waits, and plans nobody bills through Stripe.
add(41, 'Pro, renewal failed because the card ran out', 'pro_annual', { daily: 3000, joinedAgo: 368, subscriptionStatus: 'past_due' })
add(42, 'Pro by the month, payment failed', 'pro_annual', { daily: 2000, joinedAgo: 62, monthly: true, subscriptionStatus: 'past_due' })
waiting.push({ id: add(43, 'Business, moves down to Pro when its year ends', 'business', { daily: 7000, joinedAgo: 200 }), price: 'price_pro_annual' })
waiting.push({ id: add(44, 'Pro, pays by the month when its year ends', 'pro_annual', { daily: 2500, joinedAgo: 250 }), price: 'price_pro_annual_monthly' })
add(45, 'Custom plan, set up by hand', 'enterprise', { daily: 4000, joinedAgo: 300, stripeCustomerId: null, stripeSubscriptionId: null })
add(46, 'Pro, set up by hand', 'pro_annual', { daily: 1500, joinedAgo: 180, stripeSubscriptionId: null })
add(47, 'Business 6 million, paid by the month', 'business_max', { daily: 120_000, joinedAgo: 130, monthly: true })
add(48, 'Free, new, third day of the traffic check', 'free', { daily: 41, joinedAgo: 3 })
const boss = add(16, 'Workspace owner on Pro', 'pro_annual', { used: 141_000, name: 'Alex Demo' })
const admin = add(17, 'Workspace admin (not the owner)', 'free', { banners: [] })
const editor = add(18, 'Workspace editor (not the owner)', 'free', { banners: [] })
team(900, boss, 'Demo workspace', [[admin, 'admin'], [editor, 'editor']])

// Consent records: a busy account, one with a handful of awkward ones, and a workspace. Business number 28 has none.
const PAGES = ['/', '/shop', '/shop/boots', '/blog/spring-sale', '/contact']
const COUNTRIES = ['CA', 'CA', 'US', 'GB', 'FR', 'unknown']
function records(userId, bannerIds, count, days, teamId = null) {
  for (let i = 0; i < count; i++) {
    const decision = ['accept', 'accept', 'reject', 'accept', 'custom'][i % 5]
    const allowed = decision === 'accept' || (decision === 'custom' && i % 2 === 0)
    tables.consent_records.push({
      id: uuid(9e9 + tables.consent_records.length), banner_id: bannerIds[i % bannerIds.length], user_id: userId, team_id: teamId,
      consent_id: uuid(8e9 + tables.consent_records.length), hashed_cookie_id: 'a'.repeat(64), decision,
      recorded_at: new Date(now.getTime() - (i * days * DAY) / count).toISOString().replace('Z', '+00:00'),
      categories: { analytics: decision !== 'reject', marketing: allowed, functionality: allowed }, country: COUNTRIES[i % 6], page_path: PAGES[i % 5],
    })
  }
}
add(28, 'Business, brand new, no consent records yet', 'business', { banners: [['Store', 1]] })
add(29, 'Starter, brand new, nobody has chosen yet', 'starter', { banners: [['Main website', 1]] })
add(30, 'Starter, a very good year', 'starter', { daily: 380, joinedAgo: 210 })
const agency = add(31, 'Workspace owner on Business', 'business', { used: 210_000, name: 'Sam Demo', banners: [['=SUM(A1:A9), a name that looks like a formula', 1]] })
const agencyAdmin = add(32, 'Workspace admin, owner on Business', 'free', { banners: [] })
const agencyEditor = add(33, 'Workspace editor, owner on Business', 'free', { banners: [] })
team(901, agency, 'Agency workspace', [[agencyAdmin, 'admin'], [agencyEditor, 'editor']])
records(uuid(12), [uuid(1201), uuid(1202)], 260_000, 90)
records(uuid(13), [uuid(1301)], 1, 1)
records(uuid(10), [uuid(1001), uuid(1002)], 140, 40)
records(agency, [uuid(3101)], 2_300, 30, uuid(901))
