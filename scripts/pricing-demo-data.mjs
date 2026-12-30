/** Made-up accounts for scripts/pricing-demo.mjs, one per state worth looking at. */
export const accounts = []
export const tables = { User: [], Team: [], TeamMember: [], SimpleBanners: [], banner_stats: [], free_view_counts: [], view_accounts: [], view_usage_months: [], view_topups: [], Payment: [] }

const DAY = 86_400_000
const now = new Date()
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const day = (ago) => new Date(now.getTime() - ago * DAY).toISOString().slice(0, 10)
const month = `${now.toISOString().slice(0, 7)}-01`
const dayOfMonth = now.getUTCDate()
/** Real sites are quieter on some days. Same shape every run. */
const wobble = [1.1, 1.05, 0.95, 1.15, 1, 0.8, 0.95]

/** Yearly plans have a subscription in the pretend Stripe. */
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
 * `used` is this month's total; earlier months follow from it. `banners` are [name, share of the views].
 */
function add(n, label, planTier, { used = 0, banners = [['Main website', 1]], from = 'new', since = 150, topup, monthRow, limitsFrom, topups = [], ...user } = {}) {
  const id = uuid(n)
  accounts.push({ id, label })
  const joined = new Date(now.getTime() - (from === 'new' ? 40 : 400) * DAY).toISOString()
  tables.User.push({ id, name: `Demo ${n}`, email: `demo${n}@example.com`, password: null, planTier, currentTeamId: null, hasConsentBanner: true, createdAt: joined, upgradedAt: planTier === 'free' ? null : joined, ...paying(n, planTier), ...user })
  banners.forEach(([name, share], i) => {
    const bannerId = uuid(n * 100 + i + 1)
    tables.SimpleBanners.push({ id: bannerId, userId: id, name, isActive: true, config: bannerConfig, createdAt: joined, updatedAt: joined })
    if (!used) return
    const weights = Array.from({ length: dayOfMonth }, (_, d) => wobble[d % 7])
    const perWeight = (used * share) / weights.reduce((a, b) => a + b, 0)
    for (let ago = 0; ago < since; ago++) {
      const fade = ago < dayOfMonth ? 1 : 1 - (ago / since) * 0.6
      const views = Math.round(perWeight * wobble[(dayOfMonth - 1 - ago + 700) % 7] * fade)
      tables.banner_stats.push({ user_id: id, banner_id: bannerId, date: day(ago), impressions: views, accepts: Math.round(views * 0.4), rejects: Math.round(views * 0.2) })
    }
  })
  if (topup || limitsFrom) tables.view_accounts.push({ account_id: id, topup_balance: topup || 0, limits_apply_from: limitsFrom || null })
  if (monthRow) tables.view_usage_months.push({ account_id: id, month, allowance: 0, topup_used: 0, waived: 0, ran_out_at: null, stops_at: null, ...monthRow })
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
add(4, 'Free, used up, banner about to stop', 'free', { used: 1340, monthRow: { ran_out_at: at(-3), stops_at: at(4) < monthEnd ? at(4) : monthEnd } })
add(5, 'Free, banner stopped', 'free', { used: 2150, monthRow: { ran_out_at: at(-9), stops_at: at(-2) } })
add(6, 'Free, used up but has added views', 'free', { used: 3400, topup: 7600, monthRow: { topup_used: 2400 }, topups: [[12, 10_000]] })
add(7, 'Free, from before the new pricing, notice sent', 'free', { used: 4200, from: 'old', limitsFrom: at(33).slice(0, 7) + '-01' })
add(8, 'Starter', 'starter', { used: 6100 })
add(9, 'Starter, over, Pro would be cheaper', 'starter', { used: 38_500, topups: [[45, 25_000], [20, 25_000, 25_000]] })
add(10, 'Pro, four banners', 'pro_annual', { used: 92_400, banners: [['Main website', 0.62], ['Online shop', 0.25], ['A very long banner name that somebody typed for the holiday campaign landing page 2026', 0.13], ['Careers page', 0]] })
add(11, 'Pro, over its limit', 'pro_annual', { used: 288_000 })
add(12, 'Business, 1 million views', 'business', { used: 640_000, banners: [['Store', 0.8], ['Blog', 0.2]] })
add(13, 'Business, 6 million views', 'business_max', { used: 5_120_000, topups: [[60, 750_000]], topup: 750_000 })
add(14, 'Yearly Pro from before, no notice yet', 'pro_annual', { used: 410_000, from: 'old' })
add(15, 'Lifetime customer', 'pro_lifetime', { used: 73_000, from: 'old' })
add(19, 'Lifetime customer who added yearly Pro', 'pro_annual', { used: 310_000, stripePaymentIntentId: 'pi_demo19' })
add(20, 'Pro, cancelled, runs until the end of its year', 'pro_annual', { used: 6100, subscriptionStatus: 'ending', subscriptionEndsAt: at(325) })
add(21, 'Free, a cancelled Pro plan ended this month', 'free', { used: 6100, subscriptionStatus: 'canceled', monthRow: { allowance: 250_000 } })
add(22, 'Lifetime customer who moved up to Business', 'business', { used: 1_310_000, stripePaymentIntentId: 'pi_demo22' })
const boss = add(16, 'Workspace owner on Pro', 'pro_annual', { used: 141_000, name: 'Alex Demo' })
const admin = add(17, 'Workspace admin (not the owner)', 'free', { banners: [] })
const editor = add(18, 'Workspace editor (not the owner)', 'free', { banners: [] })
team(900, boss, 'Demo workspace', [[admin, 'admin'], [editor, 'editor']])
