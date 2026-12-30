/** The words that go with each plan. Every number comes from lib/plan-settings.ts. */
import { PLAN_FEATURES } from '@/lib/plan-restrictions'
import {
  BUSINESS_SIZES, GRACE_DAYS, PLAN_ORDER, PLAN_SETTINGS, TOPUP_USD,
  formatUsd, formatViews, formatViewsShort, isBusiness, type MeteredPlan,
} from '@/lib/plan-settings'
import type { PlanFeatures } from '@/types'

/** The four cards. Business holds two sizes. */
export const CARD_PLANS = ['free', 'starter', 'pro_annual', 'business'] as const
export type CardPlan = (typeof CARD_PLANS)[number]

export const cardFor = (plan: MeteredPlan): CardPlan => (isBusiness(plan) ? 'business' : (plan as CardPlan))

export const PLAN_FOR: Record<CardPlan, string> = {
  free: 'A small local site, like a café or a tradesperson',
  starter: 'A busy small business site or an active blog',
  pro_annual: 'An online shop, or a business with several sites',
  business: 'A large store, or a news or community site',
}

export const PLAN_INCLUDES: Record<CardPlan, { heading: string; items: string[] }> = {
  free: {
    heading: 'What you get',
    items: ['1 banner', 'Modes for GDPR, PIPEDA and CCPA', 'Many languages, English and French included', 'A small "Powered by" link stays on the banner'],
  },
  starter: {
    heading: 'Everything in Free, and',
    items: ['No "Powered by" link', 'Help by email', 'Still 1 banner'],
  },
  pro_annual: {
    heading: 'Everything in Starter, and',
    items: ['Unlimited banners', 'Statistics and Google Analytics 4', 'Location rules, Quebec included', 'Consent logs', 'Hosted privacy policies', 'Your whole team'],
  },
  business: {
    heading: 'Everything in Pro, and',
    items: ['Room for a lot more views', `Support from a person on the ${formatViewsShort(PLAN_SETTINGS.business_max.monthlyViews)} size`],
  },
}

export const VIEW_EXPLAINED =
  "A view is counted each time your banner is shown to someone who hasn't chosen yet. People who already accepted or declined don't count."

export const topupLine = (plan: MeteredPlan): string =>
  `${formatUsd(TOPUP_USD)} adds ${formatViews(PLAN_SETTINGS[plan].topupViews)} views`

/** What happens when the month's views are used up. */
export function overLine(plan: MeteredPlan): string {
  return PLAN_SETTINGS[plan].whenOver === 'stop'
    ? `We email you. Add views within ${GRACE_DAYS} days or the banner stops until next month.`
    : 'We email you. Your banner stays on.'
}

/** "Up to 10,000" and so on: one per plan, for people who know their number. */
export const VIEW_RANGES: { plan: MeteredPlan; label: string }[] = PLAN_ORDER.map((plan, i) => ({
  plan,
  label: i === PLAN_ORDER.length - 1
    ? `Over ${formatViewsShort(PLAN_SETTINGS[PLAN_ORDER[i - 1]].monthlyViews)}`
    : `Up to ${formatViewsShort(PLAN_SETTINGS[plan].monthlyViews)}`,
}))

// ── The full comparison ─────────────────────────────────────────────

type Cell = string | boolean
export interface CompareRow { label: string; cells: Record<CardPlan, Cell> }

const both = (show: (plan: MeteredPlan) => string) => BUSINESS_SIZES.map(show).join(' or ')
const perPlan = (show: (plan: MeteredPlan) => Cell, business?: Cell): Record<CardPlan, Cell> => ({
  free: show('free'), starter: show('starter'), pro_annual: show('pro_annual'), business: business ?? show('business'),
})
const feature = (label: string, key: keyof PlanFeatures): CompareRow => ({ label, cells: perPlan((plan) => Boolean(PLAN_FEATURES[plan][key])) })

export const COMPARE_ROWS: CompareRow[] = [
  { label: 'Price a year (USD)', cells: perPlan((p) => formatUsd(PLAN_SETTINGS[p].yearlyUsd), both((p) => formatUsd(PLAN_SETTINGS[p].yearlyUsd))) },
  { label: 'Views a month', cells: perPlan((p) => formatViewsShort(PLAN_SETTINGS[p].monthlyViews), both((p) => formatViewsShort(PLAN_SETTINGS[p].monthlyViews))) },
  { label: `Views one ${formatUsd(TOPUP_USD)} top-up adds`, cells: perPlan((p) => formatViews(PLAN_SETTINGS[p].topupViews), both((p) => formatViews(PLAN_SETTINGS[p].topupViews))) },
  { label: 'Banner stays on when views run out', cells: perPlan((p) => PLAN_SETTINGS[p].whenOver !== 'stop' || `${GRACE_DAYS} days`) },
  { label: 'Banners', cells: perPlan((p) => (PLAN_FEATURES[p].maxBanners === 'unlimited' ? 'Unlimited' : String(PLAN_FEATURES[p].maxBanners))) },
  feature('No "Powered by" link', 'hasBrandingRemoval'),
  feature('Statistics', 'hasInternalAnalytics'),
  feature('Google Analytics 4', 'hasGA4Integration'),
  feature('Location rules, Quebec included', 'hasGeoTargeting'),
  feature('Consent logs', 'hasConsentLogs'),
  feature('Hosted privacy policies', 'hasPrivacyPolicyGenerator'),
  feature('Your logo on the banner', 'hasImageUpload'),
  feature('Pop-up and slide-in layouts', 'hasCustomLayouts'),
  feature('Team members', 'hasTeamCollaboration'),
  { label: 'Support', cells: { free: 'Help pages', starter: 'Email', pro_annual: 'Priority email', business: 'Priority email, or a person on the larger size' } },
]
