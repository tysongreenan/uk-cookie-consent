/**
 * Free-plan banner view counting.
 *
 * A "view" is the banner being shown to a visitor who has not chosen yet
 * (the same moment paid plans record an impression). Returning visitors with a
 * saved choice never see the banner, so they never count.
 *
 * With the new pricing off, this only counts. With it on (lib/plan-settings.ts), Free
 * and Starter views go into banner_stats, like paid ones, together with accepts and
 * rejects: those are what tells a bot flood from real visitors.
 */

import { PLAN_SETTINGS, newPricingOn } from '@/lib/plan-settings'

/** Banner views a free account gets per calendar month (UTC). */
export const FREE_VIEW_LIMIT = PLAN_SETTINGS.free.monthlyViews

/**
 * Every view is counted until a banner reaches this many in the month. Past it
 * the site is already well over the limit, so we only hear about 1 view in
 * SAMPLED_VIEW_WEIGHT and add that weight each time. This caps what a busy free
 * site can cost us in requests.
 */
export const FULL_COUNT_UNTIL = Math.max(2_000, FREE_VIEW_LIMIT * 2)
export const SAMPLED_VIEW_WEIGHT = 20

export const FREE_VIEW_EVENT = 'view'

/** First day of the UTC month, as YYYY-MM-DD. */
export function viewMonth(now: Date = new Date()): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`
}

/** How many views one counted request stands for, given the month's count so far. */
export function viewWeightFor(viewsThisMonth: number | null | undefined): number {
  return (viewsThisMonth ?? 0) >= FULL_COUNT_UNTIL ? SAMPLED_VIEW_WEIGHT : 1
}

/** Only the two weights the banner script can send are accepted; anything else counts as 1. */
export function safeViewWeight(weight: unknown): number {
  return weight === SAMPLED_VIEW_WEIGHT ? SAMPLED_VIEW_WEIGHT : 1
}

/**
 * Client code baked into banner.js for free owners. Defines _cbCountFreeView(),
 * which sends at most one small request per banner view.
 */
export function buildFreeViewCounterJs(opts: {
  userId: string
  bannerId: string
  weight: number
  trackUrl: string
  /** UTC month (YYYY-MM-01) the weight was decided for. Defaults to the current month. */
  month?: string
  /** New pricing: also report accepts and rejects, and skip automated browsers. */
  withChoices?: boolean
}): string {
  const weight = safeViewWeight(opts.weight)
  const month = opts.month ?? viewMonth()
  return `
  // Free plan: count banner views (no visitor details are sent)
  function _cbCountFreeView(${opts.withChoices ? 'choice' : ''}) {
    try {
${opts.withChoices ? '      if (navigator.webdriver) return;\n' : ''}      var weight = ${weight};
      // The weight was decided for one UTC month. In a later month this cached
      // script may be stale, so report every view until banner.js is refreshed.
      var d = new Date();
      var m = d.getUTCMonth() + 1;
      var month = d.getUTCFullYear() + '-' + (m < 10 ? '0' : '') + m + '-01';
      if (month !== ${JSON.stringify(month)}) weight = 1;
      if (weight > 1 && Math.random() * weight >= 1) return;
      var payload = JSON.stringify({
        userId: ${JSON.stringify(opts.userId)},
        bannerId: ${JSON.stringify(opts.bannerId)},
        events: [{ type: ${opts.withChoices ? 'choice || ' : ''}${JSON.stringify(FREE_VIEW_EVENT)}, weight: weight }]
      });
      var sent = false;
      if (navigator.sendBeacon) {
        sent = navigator.sendBeacon(${JSON.stringify(opts.trackUrl)}, new Blob([payload], { type: 'text/plain' }));
      }
      if (!sent) {
        var xhr = new XMLHttpRequest();
        xhr.open('POST', ${JSON.stringify(opts.trackUrl)}, true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.send(payload);
      }
    } catch (e) {}
  }
`
}

/** Views of one banner this month, wherever they were counted. 0 on any error. */
export async function bannerViewsThisMonth(supabase: any, userId: string, bannerId: string, now: Date = new Date()): Promise<number> {
  const month = viewMonth(now)
  const inMonthlyCount = async () => {
    const { data } = await supabase.from('free_view_counts').select('views')
      .eq('user_id', userId).eq('banner_id', bannerId).eq('month', month).maybeSingle()
    return Number(data?.views) || 0
  }
  const inDailyTotals = async () => {
    if (!newPricingOn(now)) return 0
    const { data } = await supabase.from('banner_stats').select('impressions')
      .eq('user_id', userId).eq('banner_id', bannerId).gte('date', month)
    return (data || []).reduce((sum: number, r: { impressions: number | null }) => sum + (Number(r.impressions) || 0), 0)
  }
  const [monthly, daily] = await Promise.all([inMonthlyCount().catch(() => 0), inDailyTotals().catch(() => 0)])
  return monthly + daily
}

/** Browsers that say they are automated. They run scripts, so they would count as views. */
export function looksAutomated(userAgent: string | null): boolean {
  return /bot\b|crawl|spider|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|phantomjs|puppeteer|playwright|selenium/i.test(userAgent || '')
}

/**
 * New pricing, Free and Starter: the counts one request adds. At most one view and
 * one choice, whatever it claims. 'impression' is what an older paid script sends.
 */
export function countableEvents(events: { type?: unknown; weight?: unknown }[]): { type: 'impression' | 'accept' | 'reject'; weight: unknown }[] {
  const view = events.find((e) => e?.type === FREE_VIEW_EVENT || e?.type === 'impression')
  const choice = events.find((e) => e?.type === 'accept' || e?.type === 'reject')
  return [
    ...(view ? [{ type: 'impression' as const, weight: view.weight }] : []),
    ...(choice ? [{ type: choice.type as 'accept' | 'reject', weight: choice.weight }] : []),
  ]
}

// ── High-traffic paid banners ───────────────────────────────────────
// A paid banner past this many views in the last 30 days reports 1 page view
// in SAMPLED_VIEW_WEIGHT, and each reported event counts for that many. Totals
// and rates stay accurate at that volume; requests and rows drop by ~95%.
// Consent log records (proof of consent) are never sampled.
export const SAMPLE_PAID_ABOVE_VIEWS_30D = 250_000

// The server accepts a sampled weight from half-way to the threshold, not only
// past it: banner.js is cached for a while and traffic dips, so be tolerant.
export const PAID_WEIGHT_ACCEPT_FROM_VIEWS_30D = SAMPLE_PAID_ABOVE_VIEWS_30D / 2
export const FREE_WEIGHT_ACCEPT_FROM_VIEWS = FULL_COUNT_UNTIL / 2

export function paidSampleWeightFor(viewsLast30Days: number | null | undefined): number {
  return (viewsLast30Days ?? 0) >= SAMPLE_PAID_ABOVE_VIEWS_30D ? SAMPLED_VIEW_WEIGHT : 1
}

/**
 * Sampled banners store pages by section, not by exact URL: "/products/shoes/1"
 * becomes "/products/*". The "/*" marks it as a group in reports and exports.
 */
export function sectionPath(path: string): string {
  const first = path.split('/').filter(Boolean)[0]
  if (!first) return '/'
  return path.replace(/\/+$/, '') === `/${first}` ? `/${first}` : `/${first}/*`
}

/** Today plus the previous 29 UTC dates, as the first YYYY-MM-DD of the window. */
export function paidWindowStart(now: Date = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29))
  return d.toISOString().split('T')[0]
}

/** A banner's impressions over the last 30 UTC days. Null if the database didn't answer. */
export async function paidViewsLast30Days(supabase: any, userId: string, bannerId: string, now: Date = new Date()): Promise<number | null> {
  try {
    const { data, error } = await supabase
      .from('banner_stats')
      .select('impressions')
      .eq('user_id', userId)
      .eq('banner_id', bannerId)
      .gte('date', paidWindowStart(now))
    if (error) return null
    return (data || []).reduce((sum: number, r: { impressions: number | null }) => sum + (Number(r.impressions) || 0), 0)
  } catch {
    return null
  }
}
