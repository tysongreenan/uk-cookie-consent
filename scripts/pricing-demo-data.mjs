/** Made-up accounts for scripts/pricing-demo.mjs, one per state worth looking at. */
export const accounts = []
export const tables = { User: [], Team: [], TeamMember: [], SimpleBanners: [], banner_stats: [], free_view_counts: [], view_accounts: [], view_usage_months: [], view_topups: [], Payment: [] }
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
function add(n, label, planTier, extra = {}) {
  const id = uuid(n)
  accounts.push({ id, label })
  tables.User.push({ id, name: `Demo ${n}`, email: `demo${n}@example.com`, password: null, planTier, currentTeamId: null, hasConsentBanner: true, createdAt: new Date().toISOString(), ...extra })
  return id
}
add(1, 'Free', 'free')
