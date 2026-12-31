/**
 * Pricing words for the public pages. Every place that mentions a price, a limit or a
 * plan holds two versions: today's, and the one that shows once the new pricing is on.
 * The numbers come from lib/plan-settings.ts, so changing a price changes every page.
 */
import { GRACE_DAYS, PLAN_SETTINGS, formatUsd, formatViews, newPricingOn, type MeteredPlan } from '@/lib/plan-settings'

/** `today` while the new pricing is off, `withNewPlans` once it is on. */
export const byPricing = <A, B>(today: A, withNewPlans: B): A | B => (newPricingOn() ? withNewPlans : today)

const views = (plan: MeteredPlan) => `${formatViews(PLAN_SETTINGS[plan].monthlyViews)} banner views a month`
const { starter, pro_annual: pro } = PLAN_SETTINGS

/** The new prices and limits, as they read in a sentence. */
export const NOW = {
  starterUsd: formatUsd(starter.yearlyUsd),
  proUsd: formatUsd(pro.yearlyUsd),
  maxUsd: formatUsd(PLAN_SETTINGS.business_max.yearlyUsd),
  starter: `${formatUsd(starter.yearlyUsd)} a year`,
  pro: `${formatUsd(pro.yearlyUsd)} a year`,
  proMo: `${formatUsd(pro.monthlyUsd)}/mo`,
  freeViews: views('free'),
  starterViews: views('starter'),
  proViews: views('pro_annual'),
  /** Wherever paid plans are explained in full sentences. */
  yearTotal: 'Paid plans get their views as one total for the year, so a busy month is fine.',
  graceDays: GRACE_DAYS,
  starterFor: (years: number) => formatUsd(starter.yearlyUsd * years),
  proFor: (years: number) => formatUsd(pro.yearlyUsd * years),
}

/** The plans with consent logs and everything we add later. */
export const FULL_PRO = byPricing('Pro Annual and Enterprise', 'Pro and Business')
