/**
 * Every price, view limit and top-up size, in one place. The pricing page, the
 * dashboard, the emails, checkout and the tests all read them from here.
 *
 * Changing a price also needs a matching price in Stripe: checkout compares the two and
 * refuses to sell when they differ.
 */

export type MeteredPlan = 'free' | 'starter' | 'pro_annual' | 'business' | 'business_max'

/** How often a paid plan is billed. Same features and the same views a month either way. */
export type BillingPeriod = 'month' | 'year'

export interface PlanSettings {
  name: string
  /** US dollars a year. */
  yearlyUsd: number
  /** US dollars a month, for people who pay by the month. */
  monthlyUsd: number
  /**
   * Banner views a month, as the site says it. Free gets this many each calendar month
   * (UTC). Paid by the year: twelve times this, as one total for the billing year. Paid by
   * the month: this many each billing month, and what is left does not carry over.
   */
  monthlyViews: number
  /** Views one top-up buys on this plan. */
  topupViews: number
  /**
   * What happens to an account that stays over its limit after the emails. This is the
   * one place to change it: the hourly job, banner.js and all the wording follow.
   * 'stop': the banner stops after GRACE_DAYS, until the views start again.
   * 'remind': an email each month and a dashboard notice, nothing else.
   */
  whenOver: 'stop' | 'remind'
}

export const PLAN_SETTINGS: Record<MeteredPlan, PlanSettings> = {
  free: { name: 'Free', yearlyUsd: 0, monthlyUsd: 0, monthlyViews: 1_000, topupViews: 10_000, whenOver: 'stop' },
  starter: { name: 'Starter', yearlyUsd: 49, monthlyUsd: 6, monthlyViews: 10_000, topupViews: 25_000, whenOver: 'remind' },
  pro_annual: { name: 'Pro', yearlyUsd: 99, monthlyUsd: 12, monthlyViews: 250_000, topupViews: 100_000, whenOver: 'remind' },
  business: { name: 'Business', yearlyUsd: 199, monthlyUsd: 24, monthlyViews: 1_000_000, topupViews: 250_000, whenOver: 'remind' },
  business_max: { name: 'Business', yearlyUsd: 325, monthlyUsd: 39, monthlyViews: 6_000_000, topupViews: 750_000, whenOver: 'remind' },
}

/** Cheapest first. The two Business sizes are separate plans underneath, one card on the page. */
export const PLAN_ORDER: MeteredPlan[] = ['free', 'starter', 'pro_annual', 'business', 'business_max']

/** The paid plans. Each is sold by the year and by the month. */
export const YEARLY_PLANS = PLAN_ORDER.filter((plan) => PLAN_SETTINGS[plan].yearlyUsd > 0)

/** What a plan gives for one period: a month on Free and when paid by the month, else the whole billing year. */
export const includedViews = (plan: MeteredPlan, period: BillingPeriod = 'year'): number =>
  PLAN_SETTINGS[plan].monthlyViews * (PLAN_SETTINGS[plan].yearlyUsd > 0 && period === 'year' ? 12 : 1)

export const priceOf = (plan: MeteredPlan, period: BillingPeriod = 'year'): number =>
  PLAN_SETTINGS[plan][period === 'month' ? 'monthlyUsd' : 'yearlyUsd']

/** What User.billingCycle holds for each. */
export const BILLING_CYCLE: Record<BillingPeriod, 'monthly' | 'annual'> = { month: 'monthly', year: 'annual' }

/** How a paid account is billed. Anything but "monthly" is by the year, like every account from before monthly was sold. */
export const billedBy = (account: { billingCycle?: string | null }): BillingPeriod =>
  account.billingCycle === BILLING_CYCLE.month ? 'month' : 'year'

/**
 * What we promise on each way of paying. NOT APPROVED YET: a refund on yearly plans only, in the 30 days after the plan starts. Not on renewals.
 * This is the one place that says so.
 */
export const REFUND_LINE: Record<BillingPeriod, string> = {
  year: 'Full refund in your first 30 days. Cancel any time.',
  month: 'Cancel any time. You keep the plan until the month you paid for ends.',
}

/** One top-up costs the same on every plan. */
export const TOPUP_USD = 5

/** What existing lifetime customers pay a year for Pro. The Stripe coupon decides what is charged. */
export const LOYALTY_YEARLY_USD = 49

/** What this account pays for a plan. The lifetime price is for Pro only. */
export const yearlyPriceFor = (plan: MeteredPlan, ownsLifetime = false): number =>
  ownsLifetime && plan === 'pro_annual' ? LOYALTY_YEARLY_USD : PLAN_SETTINGS[plan].yearlyUsd

/** The price to show this account, and what it is for. The lifetime price is by the year only. */
export function shownPrice(plan: MeteredPlan, period: BillingPeriod, ownsLifetime = false): { usd: number; period: BillingPeriod } {
  if (period === 'year' || (ownsLifetime && plan === 'pro_annual')) return { usd: yearlyPriceFor(plan, ownsLifetime), period: 'year' }
  return { usd: priceOf(plan, period), period }
}

/** Emails and dashboard notices go out at these shares of the views for the month (Free) or the year (paid). */
export const WARN_AT = 0.8

/** Days between the "you've used them all" email and a free banner stopping. */
export const GRACE_DAYS = 7

/** Notice an account from before the new pricing gets before a limit applies to it. */
export const NOTICE_DAYS = 30

export function isMeteredPlan(tier: string | null | undefined): tier is MeteredPlan {
  return PLAN_ORDER.includes(tier as MeteredPlan)
}

/** The sizes inside the Business card. */
export const BUSINESS_SIZES = ['business', 'business_max'] as const satisfies readonly MeteredPlan[]

export const isBusiness = (plan: string | null | undefined): boolean => plan === 'business' || plan === 'business_max'

// ── The off switch ──────────────────────────────────────────────────

/**
 * The day the new pricing started, or null while it is off (the default).
 *
 * NEW_PRICING_FROM=YYYY-MM-DD turns everything on: new plans on sale, limits,
 * notices, emails, the usage page. Unset, not a date, or in the future means off.
 * Set it to the day it is turned on: accounts from before that date count as
 * existing customers and get notice first. Needs a new deployment to take effect.
 */
export const newPricingFrom = (now: Date = new Date()): Date | null =>
  // next.config.mjs also hands this one value to the browser code.
  startDay(process.env.NEW_PRICING_FROM, now)

/** YYYY-MM-DD as the start of that day, or null when it is missing, not a date, or still to come. */
export function startDay(raw: string | undefined, now: Date): Date | null {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null
  const from = new Date(`${raw}T00:00:00Z`)
  if (Number.isNaN(from.getTime()) || from.toISOString().slice(0, 10) !== raw || from > now) return null
  return from
}

export function newPricingOn(now: Date = new Date()): boolean {
  return newPricingFrom(now) !== null
}

/** The day the free 7-day traffic check started (lib/traffic-check.ts), or null while it is off. Server only: the browser never sees the value. */
export const trafficCheckFrom = (now: Date = new Date()): Date | null =>
  newPricingOn(now) ? startDay(process.env.TRAFFIC_CHECK_FROM, now) : null

// ── The cheapest plan at a given pace ───────────────────────────────

/** A year on this plan at this many views a month, top-ups included. */
export function yearlyCost(plan: MeteredPlan, viewsPerMonth: number, period: BillingPeriod = 'year'): number {
  const { monthlyViews, topupViews } = PLAN_SETTINGS[plan]
  const over = Math.round(Math.max(0, viewsPerMonth - monthlyViews) * 12)
  // Paid by the year is one total. Otherwise added views don't expire, so they carry over too.
  return priceOf(plan, period) * (period === 'month' ? 12 : 1) + Math.ceil(over / topupViews) * TOPUP_USD
}

/** The cheapest plan at this pace; the bigger plan when two cost the same. */
export function cheapestPlan(viewsPerMonth: number, allowed: MeteredPlan[] = PLAN_ORDER, period: BillingPeriod = 'year'): MeteredPlan {
  return allowed.reduce((best, plan) => (yearlyCost(plan, viewsPerMonth, period) <= yearlyCost(best, viewsPerMonth, period) ? plan : best))
}

// ── Wording helpers ─────────────────────────────────────────────────

export const formatViews = (views: number): string => Math.round(views).toLocaleString('en-US')
/** "1 million", "250,000": for limits in headings, where digits are hard to compare. */
export const formatViewsShort = (views: number): string =>
  views >= 1_000_000 ? `${(views / 1_000_000).toLocaleString('en-US', { maximumFractionDigits: 2 })} million` : formatViews(views)
/** "6M", "250,000": where there is only room for a few letters. */
export const formatViewsTiny = (views: number): string => (views >= 1_000_000 ? `${(views / 1_000_000).toLocaleString('en-US')}M` : formatViews(views))
/** "Pro", or "Business, 6 million views" where the name alone doesn't say which size. */
export function planLabelFor(plan: MeteredPlan): string {
  const { name, monthlyViews } = PLAN_SETTINGS[plan]
  return isBusiness(plan) ? `${name}, ${formatViewsShort(monthlyViews)} views` : name
}
export const formatUsd = (usd: number): string => `$${usd.toLocaleString('en-US')}`
/** "$12 a month", "$99 a year". */
export const priceWords = (plan: MeteredPlan, period: BillingPeriod): string => `${formatUsd(priceOf(plan, period))} a ${period}`
