/** The words that go with each plan. Every number comes from lib/plan-settings.ts. */
import { PLAN_FEATURES } from '@/lib/plan-restrictions'
import {
  BUSINESS_SIZES, GRACE_DAYS, PLAN_ORDER, PLAN_SETTINGS, TOPUP_USD,
  formatUsd, formatViews, formatViewsShort, formatViewsTiny, includedViews, isBusiness, shownPrice, type BillingPeriod, type MeteredPlan,
} from '@/lib/plan-settings'
import type { PlanFeatures } from '@/types'

/** The four cards. Business holds two sizes. */
export const CARD_PLANS = ['free', 'starter', 'pro_annual', 'business'] as const
export type CardPlan = (typeof CARD_PLANS)[number]

type BusinessPlan = (typeof BUSINESS_SIZES)[number]

export const cardFor = (plan: MeteredPlan): CardPlan => (isBusiness(plan) ? 'business' : (plan as CardPlan))

export const PLAN_FOR: Record<CardPlan, string> = {
  free: 'Small local sites',
  starter: 'Busy small sites and blogs',
  pro_annual: 'Online shops and growing sites',
  business: 'Large stores and news sites',
}

export type PointIconName =
  | 'banner' | 'languages' | 'google' | 'accessibility' | 'totals' | 'noLink' | 'staysOn' | 'email'
  | 'unlimited' | 'location' | 'records' | 'statistics' | 'download' | 'report' | 'cheaper' | 'person'
export interface PlanPoint { text: string; icon: PointIconName }
/** Under the thin line on a card: four features at most, 2 to 4 words each. The rest is in the comparison table. */
export interface PlanPoints { heading: string; points: PlanPoint[] }

const point = (icon: PointIconName, text: string): PlanPoint => ({ icon, text })
const DOWNLOAD = point('download', 'Download consent logs')
const REPORT = point('report', 'Monthly report')
const PERSON = point('person', 'Support from a person')

/** Only what works today and is on this plan in lib/plan-restrictions.ts, best first. */
export const PLAN_POINTS: Record<Exclude<CardPlan, 'business'>, PlanPoints> = {
  free: {
    heading: 'Free includes:',
    points: [point('banner', '1 banner'), point('google', 'Google Consent Mode'), point('languages', '16 languages'), point('accessibility', 'Accessibility menu')],
  },
  starter: {
    heading: 'Everything in Free, plus:',
    points: [
      point('noLink', 'No "Powered by" link'), point('totals', 'Accept and decline totals'),
      ...(PLAN_SETTINGS.starter.whenOver === 'stop' ? [] : [point('staysOn', 'Banner never stops')]),
      point('email', 'Help by email'),
    ],
  },
  pro_annual: {
    heading: 'Everything in Starter, plus:',
    points: [point('unlimited', 'Unlimited banners'), point('location', 'Rules by location'), point('records', 'Consent logs'), point('statistics', 'Full analytics')],
  },
}

/** Business for someone who owns Pro for life: they have no view limit, so views don't count for them. */
const LIFETIME_BUSINESS_POINTS: Record<BusinessPlan, PlanPoints> = {
  business: { heading: 'Everything in yearly Pro, plus:', points: [DOWNLOAD, REPORT] },
  business_max: { heading: 'Everything in yearly Pro, plus:', points: [DOWNLOAD, REPORT, PERSON] },
}

export function pointsFor(plan: MeteredPlan, noLimit = false): PlanPoints {
  if (plan !== 'business' && plan !== 'business_max') return PLAN_POINTS[plan]
  if (noLimit) return LIFETIME_BUSINESS_POINTS[plan]
  // One top-up costs the same everywhere and adds more here.
  const cheaper = PLAN_SETTINGS[plan].topupViews > PLAN_SETTINGS.pro_annual.topupViews ? [point('cheaper', 'Cheaper extra views')] : []
  return { heading: 'Everything in Pro, plus:', points: [DOWNLOAD, REPORT, ...cheaper, ...(plan === 'business_max' ? [PERSON] : [])] }
}

export const LIFETIME_BUSINESS_LINE =
  `Business adds downloads of your consent logs, a monthly report and, on the ${formatUsd(PLAN_SETTINGS.business_max.yearlyUsd)} size, support from a person.`

/** The one line under the cards. */
export const RUN_OUT_LINE = `Run out? Add more views for ${formatUsd(TOPUP_USD)}. ${
  PLAN_ORDER.some((plan) => PLAN_SETTINGS[plan].yearlyUsd && PLAN_SETTINGS[plan].whenOver === 'stop')
    ? `Banners stop after ${GRACE_DAYS} days`
    : `Paid banners stay on; free ones stop after ${GRACE_DAYS} days`}.`

export const VIEW_EXPLAINED =
  "A view is counted each time your banner is shown to someone who hasn't chosen yet. People who already accepted or declined don't count."

export const topupLine = (plan: MeteredPlan): string =>
  `${formatUsd(TOPUP_USD)} adds ${formatViews(PLAN_SETTINGS[plan].topupViews)} views`

/** What happens when the views are used up. */
export function overLine(plan: MeteredPlan): string {
  return PLAN_SETTINGS[plan].whenOver === 'stop'
    ? `We email you. Add views within ${GRACE_DAYS} days or the banner stops until ${PLAN_SETTINGS[plan].yearlyUsd ? 'your year starts again' : 'next month'}.`
    : 'We email you. Your banner stays on.'
}

/** Behind the info icon on a plan card, one short line each. */
export const viewsInfo = (plan: MeteredPlan, period: BillingPeriod = 'year'): string[] => [
  !PLAN_SETTINGS[plan].yearlyUsd ? 'Starts again every month.'
    : period === 'month' ? "Starts again every month. Unused views don't carry over."
      : `${formatViewsShort(includedViews(plan))} a year. Use them in any month.`,
  `${topupLine(plan)}.`,
  PLAN_SETTINGS[plan].whenOver === 'stop' ? `Run out? The banner stops after ${GRACE_DAYS} days.` : 'Run out? Your banner stays on.',
]
/** Last in the same box. */
export const VIEW_IN_SHORT = "A view: your banner shown to someone who hasn't chosen yet."

/** "Up to 10,000" and so on: one per plan, for people who know their number. */
export const VIEW_RANGES: { plan: MeteredPlan; label: string }[] = PLAN_ORDER.map((plan, i) => ({
  plan,
  label: i === PLAN_ORDER.length - 1
    ? `Over ${formatViewsShort(PLAN_SETTINGS[PLAN_ORDER[i - 1]].monthlyViews)}`
    : `Up to ${formatViewsShort(PLAN_SETTINGS[plan].monthlyViews)}`,
}))

// ── The full comparison ─────────────────────────────────────────────

type Cell = string | boolean
/** `info` is one short sentence behind the "i", only where the label doesn't explain itself. */
export interface CompareRow { label: string; info?: string; cells: Record<CardPlan, Cell> }
export interface CompareGroup { title: string; rows: CompareRow[] }

const both = (show: (plan: MeteredPlan) => string) => BUSINESS_SIZES.map(show).join(' or ')
const perPlan = (show: (plan: MeteredPlan) => Cell, business?: Cell): Record<CardPlan, Cell> => ({
  free: show('free'), starter: show('starter'), pro_annual: show('pro_annual'), business: business ?? show('business'),
})
const feature = (label: string, key: keyof PlanFeatures, info?: string): CompareRow =>
  ({ label, info, cells: perPlan((plan) => Boolean(PLAN_FEATURES[plan][key])) })

/** Under the plan's name in the table. Both Business sizes share a column, so it has two prices. */
export function comparePrice(card: CardPlan, period: BillingPeriod = 'year', ownsLifetime = false): { price: string; line: string } {
  const show = (plan: MeteredPlan) => formatUsd(shownPrice(plan, period, ownsLifetime).usd)
  if (card === 'free') return { price: show(card), line: 'No card needed' }
  const line = `USD a ${shownPrice(card, period, ownsLifetime).period}`
  return card === 'business' ? { price: both(show), line: `${line}, by size` } : { price: show(card), line }
}

const VIEWS_A_MONTH = perPlan((p) => formatViewsTiny(PLAN_SETTINGS[p].monthlyViews), both((p) => formatViewsTiny(PLAN_SETTINGS[p].monthlyViews)))

const viewRows = (period: BillingPeriod): CompareRow[] => [
  { label: 'Views a month', info: VIEW_IN_SHORT, cells: VIEWS_A_MONTH },
  { label: 'One total for the year', info: 'Twelve months of views at once, to use in any month.', cells: perPlan((p) => (PLAN_SETTINGS[p].yearlyUsd && period === 'year' ? formatViewsTiny(includedViews(p)) : false), period === 'year' ? both((p) => formatViewsTiny(includedViews(p))) : false) },
  { label: 'Views start again', cells: perPlan((p) => (PLAN_SETTINGS[p].yearlyUsd && period === 'year' ? 'When you renew' : 'Every month')) },
  { label: `Extra views for ${formatUsd(TOPUP_USD)}`, info: "One payment, and the views don't expire.", cells: perPlan((p) => formatViews(PLAN_SETTINGS[p].topupViews), both((p) => formatViews(PLAN_SETTINGS[p].topupViews))) },
  { label: 'Banner stays on when views run out', info: 'If it shows a number of days, the banner then stops until you add views or your views start again.', cells: perPlan((p) => PLAN_SETTINGS[p].whenOver !== 'stop' || `${GRACE_DAYS} days`) },
]

/** Someone who owns Pro for life has no view limit on Pro or Business, so the other view rows don't apply to them. */
const LIFETIME_VIEW_ROWS: CompareRow[] = [
  { label: 'Views a month', info: VIEW_IN_SHORT, cells: { ...VIEWS_A_MONTH, pro_annual: 'No limit for you', business: 'No limit for you' } },
]

export const compareGroups = (period: BillingPeriod = 'year', ownsLifetime = false): CompareGroup[] => [
  { title: 'Views', rows: ownsLifetime ? LIFETIME_VIEW_ROWS : viewRows(period) },
  { title: 'Banners and policies', rows: [
    { label: 'Banners', cells: perPlan((p) => (PLAN_FEATURES[p].maxBanners === 'unlimited' ? 'Unlimited' : String(PLAN_FEATURES[p].maxBanners))) },
    feature('No "Powered by" link', 'hasBrandingRemoval'),
    { label: 'Google Consent Mode', info: "Tells Google's tags what each visitor chose.", cells: perPlan(() => true) },
    feature('Rules by location, Quebec included', 'hasGeoTargeting', 'Your banner can ask in a different way, or language, depending on where the visitor is.'),
    feature('Your logo on the banner', 'hasImageUpload'),
    feature('Pop-up and slide-in layouts', 'hasCustomLayouts'),
    feature('Hosted privacy policies', 'hasPrivacyPolicyGenerator'),
  ] },
  { title: 'Consent records and reports', rows: [
    feature('Accept and decline totals', 'hasChoiceTotals'),
    feature('Consent logs', 'hasConsentLogs', 'A record of each choice.'),
    feature('Download consent logs', 'hasConsentExport'),
    feature('Full analytics', 'hasInternalAnalytics'),
    feature('Google Analytics 4', 'hasGA4Integration'),
    feature('Monthly report by email', 'hasMonthlyReport'),
  ] },
  { title: 'Team and support', rows: [
    feature('Team members', 'hasTeamCollaboration'),
    { label: 'Support', cells: { free: 'Setup help by email', starter: 'Email', pro_annual: 'Priority email', business: 'Priority email, or a person on the larger size' } },
  ] },
]
