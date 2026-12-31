/**
 * The sums behind the usage page, the hourly job and the emails. No database here, so
 * every rule can be tested with plain numbers. All days and months are UTC.
 */
import { PLAN_ORDER, PLAN_SETTINGS, TOPUP_USD, WARN_AT, YEARLY_PLANS, billedBy, cheapestPlan, includedViews, isBusiness, isMeteredPlan, newPricingFrom, priceOf, yearlyCost, type BillingPeriod, type MeteredPlan } from '@/lib/plan-settings'
import { PLAN_FEATURES } from '@/lib/plan-restrictions'
import { MIN_EXTRA_CHOICE_SHARE, addDays, checkDay, type Day } from '@/lib/traffic-spike'

const DAY_MS = 86_400_000
/** Average month, for turning a daily pace into a monthly one. */
export const DAYS_A_MONTH = 30.4
/** How far back a pace looks, and how many finished days it needs. A year is too long to judge by two busy weeks. */
const PACE_DAYS = { month: { back: 14, atLeast: 3 }, year: { back: 90, atLeast: 14 } } as const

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

const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS)

// ── Which month or year a day falls in ──────────────────────────────

export interface Period {
  /** How long it is. */
  kind: 'month' | 'year'
  /** A billing month or year of a paid plan. False: the calendar month. */
  paid: boolean
  /** YYYY-MM-DD. */
  start: string
  /** The first day after it: the day views start again. */
  end: string
  /** Views before this day don't count. Later than `start` when a limit began partway. */
  countFrom: string
}

/** The same day `years` later. Someone who bought on February 29 renews on the 28th, and on the 29th when there is one, like in Stripe. */
function yearsAfter(anchor: string, years: number): string {
  const year = Number(anchor.slice(0, 4)) + years
  const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1
  return `${year}${anchor.endsWith('-02-29') && !leap ? '-02-28' : anchor.slice(4)}`
}

/** The same day `months` later, or the last day of a shorter month. From January 31 to February 28 and then March 31, like in Stripe. */
function monthsAfter(anchor: string, months: number): string {
  const first = new Date(Date.UTC(Number(anchor.slice(0, 4)), Number(anchor.slice(5, 7)) - 1 + months, 1))
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  return `${isoDay(first).slice(0, 8)}${String(Math.min(Number(anchor.slice(8, 10)), last)).padStart(2, '0')}`
}

/** The billing month or year `day` falls in, worked out from the day the first one started. Needs no message from Stripe at a renewal. */
export function billingPeriod(anchor: string, day: string, period: BillingPeriod): { start: string; end: string } {
  const after = period === 'month' ? monthsAfter : yearsAfter
  const years = Number(day.slice(0, 4)) - Number(anchor.slice(0, 4))
  let n = period === 'month' ? years * 12 + Number(day.slice(5, 7)) - Number(anchor.slice(5, 7)) : years
  if (after(anchor, n) > day) n--
  return { start: after(anchor, n), end: after(anchor, n + 1) }
}
export const billingYear = (anchor: string, day: string) => billingPeriod(anchor, day, 'year')

/** The day one period before `end`. */
export const periodBefore = (end: string, period: BillingPeriod): string => (period === 'month' ? monthsAfter : yearsAfter)(end, -1)

/** The first day of someone's paid plan: what Stripe said, or else when they bought. */
export const yearAnchor = (account: { yearAnchor?: string | null; upgradedAt?: string | null }, now: Date): string => {
  const known = account.yearAnchor ? parseTime(account.yearAnchor) : parseTime(account.upgradedAt)
  return isoDay(known ?? newPricingFrom(now) ?? now)
}

/**
 * The period an account is in: the calendar month on Free, its own billing year or billing
 * month on a paid plan. `since` is the day a limit started for an account from before the new pricing.
 */
export function periodFor(
  account: { planTier: string; billingCycle?: string | null; upgradedAt?: string | null; yearAnchor?: string | null; freeFrom?: string | null },
  now: Date,
  since?: string,
): Period {
  const today = isoDay(now)
  const later = (a: string, b: string | null | undefined) => (b && b > a ? b.slice(0, 10) : a)
  if (YEARLY_PLANS.includes(account.planTier as MeteredPlan)) {
    const kind = billedBy(account)
    const span = billingPeriod(yearAnchor(account, now), today, kind)
    return { kind, paid: true, ...span, countFrom: later(span.start, since) }
  }
  const month = `${today.slice(0, 7)}-01`
  // After a paid plan ended, Free has its own full month's views from that day.
  const start = account.planTier === 'free' && account.freeFrom && account.freeFrom <= today ? later(month, account.freeFrom) : month
  return { kind: 'month', paid: false, start, end: nextMonthStart(month), countFrom: later(start, since) }
}

// ── Does a limit apply? ─────────────────────────────────────────────

export type Limit =
  /** No limit, and nothing to say about one. */
  | { applies: false }
  /** Notice has been sent: the limit starts on this day. */
  | { applies: false; from: string }
  /** `since`: the day it started, for an account from before the new pricing. Views before it were free. */
  | { applies: true; since?: string }

/** Bought Pro once for life, also while a yearly plan runs on top of it. */
export const ownsLifetimePro = (account: { planTier: string; stripePaymentIntentId?: string | null; loyaltyUpgradeEligible?: boolean | null }): boolean =>
  account.planTier === 'pro_lifetime' || account.planTier === 'pro' || Boolean(account.planTier !== 'free' && (account.stripePaymentIntentId || account.loyaltyUpgradeEligible))

/**
 * Lifetime and enterprise accounts never have a limit, and paying yearly for Pro or
 * Business on top of a lifetime purchase doesn't bring one. Accounts from before the new
 * pricing get one only after their notice (`limitsApplyFrom`), also when they move up in
 * the meantime. Unknown dates count as "from before", so a gap in the data never puts a
 * limit on someone.
 */
export function limitFor(
  account: { planTier: string; createdAt?: string | null; upgradedAt?: string | null; limitsApplyFrom?: string | null; starterFrom?: string | null; stripePaymentIntentId?: string | null; loyaltyUpgradeEligible?: boolean | null },
  now: Date = new Date(),
): Limit {
  const start = newPricingFrom(now)
  if (!start || !isMeteredPlan(account.planTier)) return { applies: false }
  if (ownsLifetimePro(account)) return { applies: false }
  const joined = parseTime(account.planTier === 'free' ? account.createdAt : account.upgradedAt)
  if (joined && joined >= start) return { applies: true }
  const { limitsApplyFrom: from } = account
  if (from && from <= isoDay(now)) return { applies: true, since: from }
  // Only sold since the new pricing. Bigger plans too, but moving up must not cost anyone the time without a limit they had left.
  if (account.planTier === 'starter') return account.starterFrom ? { applies: true, since: account.starterFrom } : { applies: true }
  if (isBusiness(account.planTier) && !joined) return { applies: true }
  return from ? { applies: false, from } : { applies: false }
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

/** Average views a day over the last finished days with a banner live (two weeks, or 90 days for a year), or null when it's too early. */
export function dailyPace(totals: { date: string; views: number }[], now: Date, kind: Period['kind'] = 'month'): number | null {
  const today = isoDay(now)
  const from = addDays(today, -PACE_DAYS[kind].back)
  const recent = totals.filter((d) => d.date >= from && d.date < today)
  if (!recent.length) return null
  // Quiet days before the first view are from before the banner was live.
  const first = recent.reduce((a, d) => (d.views > 0 && d.date < a ? d.date : a), today)
  const span = daysBetween(first, today)
  return span < PACE_DAYS[kind].atLeast ? null : recent.reduce((sum, d) => sum + d.views, 0) / span
}

/** The day the views and top-ups are used up at this pace, or null if they last until they start again. */
export function runsOutOn(left: number, perDay: number | null, now: Date, resetsOn: string): string | null {
  if (!perDay || left <= 0) return null
  // Compared as times: on a quiet site this lies thousands of years ahead, which is no longer a date.
  const at = now.getTime() + (left / perDay) * DAY_MS
  return at < Date.parse(resetsOn) ? isoDay(new Date(at)) : null
}

// ── Status and the next step ────────────────────────────────────────

export type UsageStatus = 'fine' | 'near' | 'over' | 'stopped'

export function statusFor(m: { used: number; available: number; stopsAt: string | null }, now: Date): UsageStatus {
  const stops = parseTime(m.stopsAt)
  if (stops && stops <= now) return 'stopped'
  if (m.used >= m.available) return 'over'
  return m.used >= m.available * WARN_AT ? 'near' : 'fine'
}

/** One checkout can hold this many top-ups. */
export const MAX_TOPUPS = 50

export type NextStep = { kind: 'none' } | { kind: 'topup'; count: number } | { kind: 'plan'; plan: MeteredPlan }

/** The plans someone could move up to: never fewer features, or a banner limit they are already past. */
export function plansAbove(plan: MeteredPlan, banners: number): MeteredPlan[] {
  return PLAN_ORDER.slice(PLAN_ORDER.indexOf(plan) + 1).filter((p) => {
    const max = PLAN_FEATURES[p].maxBanners
    return max === 'unlimited' || banners <= max
  })
}

export interface MoveUp { /** Added to this year's or month's total. */ views: number; /** About what Stripe charges for the rest of it. */ usd: number }

/**
 * Moving up partway through a billing year or month: the difference between the two plans, in
 * views and in money, for the days that are left. Today counts as a day left. The
 * database makes the same sum when the change is paid (move_view_plan).
 */
export function moveUp(from: MeteredPlan, to: MeteredPlan, span: { start: string; end: string }, today: string, period: BillingPeriod = 'year'): MoveUp {
  const total = daysBetween(span.start, span.end)
  const left = Math.min(Math.max(daysBetween(today, span.end), 0), total)
  return {
    views: Math.round(((includedViews(to, period) - includedViews(from, period)) * left) / total),
    usd: ((priceOf(to, period) - priceOf(from, period)) * left) / total,
  }
}

/**
 * From paying by the month to paying by the year: a new year with its full total starts that
 * day, for its price less the part of the month that was paid for and not used.
 */
export function toYearly(from: MeteredPlan, to: MeteredPlan, month: { start: string; end: string }, today: string): MoveUp {
  const total = daysBetween(month.start, month.end)
  const left = Math.min(Math.max(daysBetween(today, month.end), 0), total)
  return { views: includedViews(to), usd: priceOf(to) - (priceOf(from, 'month') * left) / total }
}

/**
 * What it costs from today until the end of the next billing year to be on `to`. The next
 * year is in it because a plan renews: near the end of a year a bigger plan costs cents
 * today and the full price soon after.
 */
function costFromHere(plan: MeteredPlan, to: MeteredPlan, year: { start: string; end: string }, today: string, left: number, perDay: number): number {
  const move = to === plan ? { views: 0, usd: 0 } : moveUp(plan, to, year, today)
  const { topupViews, yearlyUsd } = PLAN_SETTINGS[to]
  const packs = (short: number) => Math.max(0, Math.ceil(short / topupViews))
  const short = perDay * daysBetween(today, year.end) - left - move.views
  const now = Math.max(packs(short), to === plan && left <= 0 ? 1 : 0)
  // Added views don't expire, so what is left of them counts next year.
  const spare = now ? now * topupViews - Math.max(short, 0) : 0
  return move.usd + yearlyUsd + (now + packs(perDay * 365 - includedViews(to) - spare)) * TOPUP_USD
}

/**
 * One suggestion, and only when it's needed: views are running out before they start
 * again, or a bigger plan costs less than the top-ups this pace would take. `year` is
 * the billing year of a plan paid by the year. `billing`: how the plans to compare are paid.
 */
export function nextStep(opts: { plan: MeteredPlan; banners: number; left: number; perDay: number | null; daysLeft: number; status: UsageStatus; ending?: boolean; billing?: BillingPeriod; year?: { start: string; end: string; today: string } }): NextStep {
  const { plan, left, perDay, daysLeft, status, year } = opts
  const short = (perDay ?? 0) * daysLeft - left
  if (status === 'fine' && short <= 0) return { kind: 'none' }
  // A plan that is set to end can't be changed until it is turned back on.
  const allowed = [plan, ...(opts.ending ? [] : plansAbove(plan, opts.banners))]
  const cost = (to: MeteredPlan) => costFromHere(plan, to, year!, year!.today, left, perDay ?? 0)
  const best = year ? allowed.reduce((a, b) => (cost(b) <= cost(a) ? b : a)) : cheapestPlan((perDay ?? 0) * DAYS_A_MONTH, allowed, opts.billing)
  if (best !== plan) return { kind: 'plan', plan: best }
  // Near the end with enough left: nothing to buy.
  if (short <= 0 && left > 0) return { kind: 'none' }
  return { kind: 'topup', count: Math.min(MAX_TOPUPS, Math.max(1, Math.ceil(short / PLAN_SETTINGS[plan].topupViews))) }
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

/** What the webhook writes in User.subscriptionStatus while a cancelled plan runs out its year or month. */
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
