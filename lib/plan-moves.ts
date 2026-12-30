/**
 * What buying, changing or ending a plan does to an account's views. Called by the Stripe
 * webhook before it changes the plan itself, and every step can run twice: when something
 * fails halfway, Stripe sends the message again and it all runs once more.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'
import { includedViews, isMeteredPlan, newPricingOn, type MeteredPlan } from '@/lib/plan-settings'
import { settleAccount } from '@/lib/plan-usage'
import { addDays } from '@/lib/traffic-spike'
import { billingYear, isoDay, limitFor, ownsLifetimePro } from '@/lib/usage-math'

type Db = Pick<SupabaseClient, 'from' | 'rpc'>

/** The UTC day Stripe's billing year started. Renewals fall on the same date, also when a payment is late. */
export const anchorOf = (subscription: Pick<Stripe.Subscription, 'billing_cycle_anchor'>): string => isoDay(new Date(subscription.billing_cycle_anchor * 1000))

async function call(supabase: Db, name: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw new Error(`${name}: ${error.message}`)
  return data
}

/** Remembers the start of the billing year. Only for what Stripe says now, never for what an old event says. */
export async function noteBillingYear(supabase: Db, userId: string, subscription: Stripe.Subscription): Promise<void> {
  if (!newPricingOn()) return
  const anchor = anchorOf(subscription)
  const year = billingYear(anchor, isoDay(new Date()))
  await call(supabase, 'note_view_year', { p_account_id: userId, p_anchor: anchor, p_starts_on: year.start, p_ends_on: year.end })
}

/** A yearly plan was bought. Free gets its last count first, then the first year starts with its full total. */
export async function startPaidYear(supabase: Db, userId: string, plan: MeteredPlan, subscription: Stripe.Subscription): Promise<void> {
  if (!newPricingOn()) return
  await settleAccount(supabase, userId)
  const anchor = anchorOf(subscription)
  const year = billingYear(anchor, anchor)
  await call(supabase, 'start_view_year', { p_account_id: userId, p_starts_on: year.start, p_ends_on: year.end, p_plan_views: includedViews(plan) })
}

/** The plan changed on `day`: this year's total moves by the difference for the days that are left. */
export async function movePaidYear(supabase: Db, userId: string, from: string, to: MeteredPlan, subscription: Stripe.Subscription, day: string): Promise<void> {
  if (!newPricingOn() || !isMeteredPlan(from)) return
  await noteBillingYear(supabase, userId, subscription)
  await settleAccount(supabase, userId)
  const anchor = anchorOf(subscription)
  const move = (on: string) => {
    const year = billingYear(anchor, on)
    return call(supabase, 'move_view_plan', {
      p_account_id: userId, p_starts_on: year.start, p_ends_on: year.end, p_day: on, p_from_views: includedViews(from), p_to_views: includedViews(to),
    })
  }
  await move(day)
  // The message came after the plan had renewed: the new year has the new plan from its first day.
  const current = billingYear(anchor, isoDay(new Date())).start
  if (current > day) await move(current)

  // Someone without a limit so far who picked Starter, which has one: only views from today count.
  // Going back and forth within a year keeps the first day, or each time would start the count again.
  const [{ data: user, error }, { data: extra, error: extraError }] = await Promise.all([
    supabase.from('User').select('planTier, createdAt, upgradedAt, stripePaymentIntentId, loyaltyUpgradeEligible').eq('id', userId).single(),
    supabase.from('view_accounts').select('limits_apply_from, starter_from').eq('account_id', userId).maybeSingle(),
  ])
  if (error || extraError || !user) throw new Error(error?.message || extraError?.message || 'account not found')
  const limited = (planTier: string) => limitFor({ ...user, planTier, limitsApplyFrom: extra?.limits_apply_from }).applies
  const sinceEarlier = Boolean(extra?.starter_from && extra.starter_from >= billingYear(anchor, day).start)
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
