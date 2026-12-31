/**
 * What buying, changing or ending a plan does to an account's views. Called by the Stripe
 * webhook before it changes the plan itself, and every step can run twice: when something
 * fails halfway, Stripe sends the message again and it all runs once more.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'
import { includedViews, isMeteredPlan, newPricingOn, type BillingPeriod, type MeteredPlan } from '@/lib/plan-settings'
import { settleAccount } from '@/lib/plan-usage'
import { addDays } from '@/lib/traffic-spike'
import { billingPeriod, isoDay, limitFor, ownsLifetimePro, periodBefore } from '@/lib/usage-math'

type Db = Pick<SupabaseClient, 'from' | 'rpc'>

/** When the paid period runs out, in Unix seconds. Older API versions keep it on the subscription itself. */
export const periodEnd = (s: Stripe.Subscription): number | null =>
  s.items?.data[0]?.current_period_end ?? (s as unknown as { current_period_end?: number }).current_period_end ?? null

/**
 * The UTC day the billing years or months count from. Renewals fall on the same date, also
 * when a payment is late. After a change from monthly to yearly, some subscriptions keep the
 * date they had before; then the day this year ends says it.
 */
export function anchorOf(subscription: Stripe.Subscription, period: BillingPeriod = 'year'): string {
  const anchor = isoDay(new Date(subscription.billing_cycle_anchor * 1000))
  const until = periodEnd(subscription)
  if (period === 'month' || !until) return anchor
  const end = isoDay(new Date(until * 1000))
  return billingPeriod(anchor, end, period).start === end ? anchor : periodBefore(end, period)
}

async function call(supabase: Db, name: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw new Error(`${name}: ${error.message}`)
  return data
}

async function saveAnchor(supabase: Db, userId: string, anchor: string) {
  const { error } = await supabase.from('view_accounts').upsert({ account_id: userId, year_anchor: anchor }, { onConflict: 'account_id' })
  if (error) throw new Error(error.message)
}

/**
 * Remembers the start of the billing year. Only for what Stripe says now, never for what an
 * old event says, and only once `period` is what the account pays by. The day a billing month
 * starts moves only with a paid bill (`paid`): each start gives a month's views.
 */
export async function noteBillingYear(supabase: Db, userId: string, subscription: Stripe.Subscription, period: BillingPeriod = 'year', paid = false): Promise<void> {
  if (!newPricingOn()) return
  const anchor = anchorOf(subscription, period)
  if (period === 'month') return paid ? saveAnchor(supabase, userId, anchor) : undefined
  const year = billingPeriod(anchor, isoDay(new Date()), period)
  await call(supabase, 'note_view_year', { p_account_id: userId, p_anchor: anchor, p_starts_on: year.start, p_ends_on: year.end })
}

/** Starts the billing year or month that `day` is in, with the plan's full total. */
async function start(supabase: Db, userId: string, plan: MeteredPlan, period: BillingPeriod, anchor: string, day: string) {
  const span = billingPeriod(anchor, day, period)
  await call(supabase, 'start_view_year', { p_account_id: userId, p_starts_on: span.start, p_ends_on: span.end, p_plan_views: includedViews(plan, period) })
  // Someone from the 31st has a month that starts on the 28th, and one on the 31st after it.
  if (anchor !== span.start) await saveAnchor(supabase, userId, anchor)
}

/** A paid plan was bought. Free gets its last count first, then the first year or month starts with its full total. */
export async function startPaidYear(supabase: Db, userId: string, plan: MeteredPlan, subscription: Stripe.Subscription, period: BillingPeriod = 'year'): Promise<void> {
  if (!newPricingOn()) return
  await settleAccount(supabase, userId)
  const anchor = anchorOf(subscription, period)
  await start(supabase, userId, plan, period, anchor, anchor)
}

/**
 * From paying by the month to paying by the year, or back, from `day`. That is a new bill for
 * a whole period, so a new total: the old one gets its last count up to that day.
 */
export async function switchPeriod(supabase: Db, userId: string, plan: MeteredPlan, period: BillingPeriod, subscription: Stripe.Subscription, day: string): Promise<void> {
  if (!newPricingOn()) return
  const anchor = anchorOf(subscription, period)
  const from = billingPeriod(anchor, day, period).start
  await settleAccount(supabase, userId, new Date(), new Date(Date.parse(from) - 1), from)
  await start(supabase, userId, plan, period, anchor, day)
}

/** The plan changed on `day`: this year's or month's total moves by the difference for the days that are left. */
export async function movePaidYear(supabase: Db, userId: string, from: string, to: MeteredPlan, subscription: Stripe.Subscription, day: string, period: BillingPeriod = 'year'): Promise<void> {
  if (!newPricingOn() || !isMeteredPlan(from)) return
  await noteBillingYear(supabase, userId, subscription, period, true)
  await settleAccount(supabase, userId)
  const anchor = anchorOf(subscription, period)
  const move = (on: string) => {
    const year = billingPeriod(anchor, on, period)
    return call(supabase, 'move_view_plan', {
      p_account_id: userId, p_starts_on: year.start, p_ends_on: year.end, p_day: on, p_from_views: includedViews(from, period), p_to_views: includedViews(to, period),
    })
  }
  await move(day)
  // The message came after the plan had renewed: the new year has the new plan from its first day.
  const current = billingPeriod(anchor, isoDay(new Date()), period).start
  if (current > day) await move(current)

  // Someone without a limit so far who picked Starter, which has one: only views from today count.
  // Going back and forth within a year keeps the first day, or each time would start the count again.
  const [{ data: user, error }, { data: extra, error: extraError }] = await Promise.all([
    supabase.from('User').select('planTier, createdAt, upgradedAt, stripePaymentIntentId, loyaltyUpgradeEligible').eq('id', userId).single(),
    supabase.from('view_accounts').select('limits_apply_from, starter_from').eq('account_id', userId).maybeSingle(),
  ])
  if (error || extraError || !user) throw new Error(error?.message || extraError?.message || 'account not found')
  const limited = (planTier: string) => limitFor({ ...user, planTier, limitsApplyFrom: extra?.limits_apply_from }).applies
  const sinceEarlier = Boolean(extra?.starter_from && extra.starter_from >= billingPeriod(anchor, day, period).start)
  if (to === 'starter' && !sinceEarlier && !limited(from) && !ownsLifetimePro({ ...user, planTier: from })) {
    const { error: startError } = await supabase.from('view_accounts').upsert({ account_id: userId, starter_from: day }, { onConflict: 'account_id' })
    if (startError) throw new Error(startError.message)
  }
}

/** A paid plan ended on `day`. Its year gets a last count; if they are on Free now, Free counts from this day. */
export async function endPaidYear(supabase: Db, userId: string, day: string, then: 'free' | 'pro_lifetime'): Promise<void> {
  if (!newPricingOn()) return
  // The day before, so a plan that ran its full year isn't counted into a next one.
  // Null when it was bought that same day: then there is nothing to close but today.
  const now = new Date()
  const closed = await settleAccount(supabase, userId, now, new Date(Math.min(Date.parse(`${addDays(day, -1)}T23:59:59Z`), now.getTime())))
  if (!closed) await settleAccount(supabase, userId, now)
  if (then === 'free') await call(supabase, 'start_view_free', { p_account_id: userId, p_day: day })
}
