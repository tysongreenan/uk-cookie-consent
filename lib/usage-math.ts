/**
 * The sums behind the usage page, the hourly job and the emails. No database here, so
 * every rule can be tested with plain numbers. All days and months are UTC.
 */
import { PLAN_ORDER, PLAN_SETTINGS, WARN_AT, YEARLY_PLANS, cheapestPlan, isMeteredPlan, newPricingFrom, yearlyCost, type MeteredPlan } from '@/lib/plan-settings'
import { PLAN_FEATURES } from '@/lib/plan-restrictions'
import { MIN_EXTRA_CHOICE_SHARE, addDays, checkDay, type Day } from '@/lib/traffic-spike'

const DAY_MS = 86_400_000
/** Average month, for turning a daily pace into a monthly one. */
export const DAYS_A_MONTH = 30.4
/** Fewer finished days than this say nothing about a pace. */
const MIN_PACE_DAYS = 3

export const isoDay = (date: Date): string => date.toISOString().slice(0, 10)
export const nextMonthStart = (month: string): string => {
  const d = new Date(`${month}T00:00:00Z`)
  return isoDay(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)))
}

/** The database keeps times without a zone; they are UTC. */
export function parseTime(value: string | null | undefined): Date | null {
  if (!value) return null
  const time = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) || value.length === 10 ? value : `${value}Z`)
  return Number.isNaN(time.getTime()) ? null : time
}

// ── Does a limit apply? ─────────────────────────────────────────────

export type Limit =
  /** No limit, and nothing to say about one. */
  | { applies: false }
  /** Notice has been sent: the limit starts on this day. */
  | { applies: false; from: string }
  | { applies: true }

/** Bought Pro once for life, also while a yearly plan runs on top of it. */
export const ownsLifetimePro = (account: { planTier: string; stripePaymentIntentId?: string | null; loyaltyUpgradeEligible?: boolean | null }): boolean =>
  account.planTier === 'pro_lifetime' || account.planTier === 'pro' || Boolean(account.planTier !== 'free' && (account.stripePaymentIntentId || account.loyaltyUpgradeEligible))

/**
 * Lifetime and enterprise accounts never have a limit, and paying yearly for Pro or
 * Business on top of a lifetime purchase doesn't bring one. Accounts from before the new
 * pricing get one only after their notice (`limitsApplyFrom`). Unknown dates count as
 * "from before", so a gap in the data never puts a limit on someone.
 */
export function limitFor(
  account: { planTier: string; createdAt?: string | null; upgradedAt?: string | null; limitsApplyFrom?: string | null; stripePaymentIntentId?: string | null; loyaltyUpgradeEligible?: boolean | null },
  now: Date = new Date(),
): Limit {
  const start = newPricingFrom(now)
  if (!start || !isMeteredPlan(account.planTier)) return { applies: false }
  if (ownsLifetimePro(account)) return { applies: false }
  // Only sold since the new pricing.
  if (['starter', 'business', 'business_max'].includes(account.planTier)) return { applies: true }
  const joined = parseTime(account.planTier === 'free' ? account.createdAt : account.upgradedAt)
  if (joined && joined >= start) return { applies: true }
  if (!account.limitsApplyFrom) return { applies: false }
  return account.limitsApplyFrom <= isoDay(now) ? { applies: true } : { applies: false, from: account.limitsApplyFrom }
}

// ── Views that count ────────────────────────────────────────────────

/**
 * A banner's views per day with clear bot floods left out: a day counts as a normal one
 * when views are far above that banner's own level and choices did not rise with them.
 */
export function countedDays(days: Day[], monthlyLimit: number): { date: string; views: number }[] {
  return days.map((day) => {
    const flood = checkDay(days, day.date, 1, monthlyLimit / 2)
    // A real busy day brings some choices, even if fewer than usual. Give it the benefit of the doubt.
    const clear = flood && flood.choices - flood.normalChoices < (flood.views - flood.normalViews) * MIN_EXTRA_CHOICE_SHARE
    return { date: day.date, views: clear ? Math.round(flood.normalViews) : day.views }
  })
}

// ── Pace ────────────────────────────────────────────────────────────

/** Average views a day over the last 14 finished days with a banner live, or null when it's too early. */
export function dailyPace(totals: { date: string; views: number }[], now: Date): number | null {
  const today = isoDay(now)
  const from = addDays(today, -14)
  const recent = totals.filter((d) => d.date >= from && d.date < today)
  if (!recent.length) return null
  const first = recent.reduce((a, d) => (d.date < a ? d.date : a), today)
  const span = Math.round((Date.parse(today) - Date.parse(first)) / DAY_MS)
  return span < MIN_PACE_DAYS ? null : recent.reduce((sum, d) => sum + d.views, 0) / span
}

/** The day this month's views and top-ups are used up at this pace, or null if that isn't before the 1st. */
export function runsOutOn(left: number, perDay: number | null, now: Date, resetsOn: string): string | null {
  if (!perDay || left <= 0) return null
  const day = isoDay(new Date(now.getTime() + (left / perDay) * DAY_MS))
  return day < resetsOn ? day : null
}

// ── Status and the next step ────────────────────────────────────────

export type UsageStatus = 'fine' | 'near' | 'over' | 'stopped'

export function statusFor(m: { used: number; available: number; stopsAt: string | null }, now: Date): UsageStatus {
  const stops = parseTime(m.stopsAt)
  if (stops && stops <= now) return 'stopped'
  if (m.used >= m.available) return 'over'
  return m.used >= m.available * WARN_AT ? 'near' : 'fine'
}

export type NextStep = { kind: 'none' } | { kind: 'topup'; count: number } | { kind: 'plan'; plan: MeteredPlan }

/** The plans someone could move up to: never fewer features, or a banner limit they are already past. */
export function plansAbove(plan: MeteredPlan, banners: number): MeteredPlan[] {
  return PLAN_ORDER.slice(PLAN_ORDER.indexOf(plan) + 1).filter((p) => {
    const max = PLAN_FEATURES[p].maxBanners
    return max === 'unlimited' || banners <= max
  })
}

/**
 * One suggestion, and only when it's needed: views are running out this month, or a
 * bigger plan costs less than the top-ups this pace would take.
 */
export function nextStep(opts: { plan: MeteredPlan; banners: number; left: number; perDay: number | null; daysLeft: number; status: UsageStatus; ending?: boolean }): NextStep {
  const { plan, left, perDay, daysLeft, status } = opts
  const short = (perDay ?? 0) * daysLeft - left
  if (status === 'fine' && short <= 0) return { kind: 'none' }
  // A plan that is set to end can't be changed until it is turned back on.
  const best = cheapestPlan((perDay ?? 0) * DAYS_A_MONTH, [plan, ...(opts.ending ? [] : plansAbove(plan, opts.banners))])
  if (best !== plan) return { kind: 'plan', plan: best }
  // Near the end of a month with enough left: nothing to buy.
  if (short <= 0 && left > 0) return { kind: 'none' }
  return { kind: 'topup', count: Math.max(1, Math.ceil(short / PLAN_SETTINGS[plan].topupViews)) }
}

export interface Fix { step: Exclude<NextStep, { kind: 'none' }>; /** About what the top-ups come to in a year. */ topupUsd: number }

/** The cheapest way to live with a plan's own limit at this pace, or null when the views fit. */
export function cheapestFix(plan: MeteredPlan, banners: number, perMonth: number): Fix | null {
  if (perMonth <= PLAN_SETTINGS[plan].monthlyViews) return null
  const best = cheapestPlan(perMonth, [plan, ...plansAbove(plan, banners)])
  return {
    step: best === plan ? { kind: 'topup', count: 1 } : { kind: 'plan', plan: best },
    topupUsd: yearlyCost(best, perMonth) - PLAN_SETTINGS[best].yearlyUsd,
  }
}

// ── A plan that was cancelled ───────────────────────────────────────

/** What the webhook writes in User.subscriptionStatus while a cancelled plan runs out its year. */
export const ENDING = 'ending'

export interface PlanEnd { on: string; /** What they have afterwards. */ then: 'free' | 'pro_lifetime' }

/**
 * When a cancelled plan ends and what is left then, or null while it renews. Yearly plans
 * from before the new pricing were sold with "you keep Pro" (tierAfterCancel in lib/stripe-plans.ts).
 */
export function planEnd(
  account: { planTier: string; upgradedAt?: string | null; subscriptionStatus?: string | null; subscriptionEndsAt?: string | null; stripePaymentIntentId?: string | null; loyaltyUpgradeEligible?: boolean | null },
  now: Date = new Date(),
): PlanEnd | null {
  const ends = parseTime(account.subscriptionEndsAt)
  if (account.subscriptionStatus !== ENDING || !ends || !YEARLY_PLANS.includes(account.planTier as MeteredPlan)) return null
  const start = newPricingFrom(now)
  const bought = parseTime(account.upgradedAt)
  const keepsPro = ownsLifetimePro(account) || (account.planTier !== 'starter' && !(start && bought && bought >= start))
  return { on: isoDay(ends), then: keepsPro ? 'pro_lifetime' : 'free' }
}
