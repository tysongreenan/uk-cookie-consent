// Stripe webhook handler — one-time payments + subscriptions by the year or the month.
// Uses Supabase client directly (not Prisma) to avoid PgBouncer transaction-mode issues.
import { NextRequest, NextResponse } from 'next/server'
import { createClient, SupabaseClient } from '@supabase/supabase-js'
import { validatePaymentAmount } from '@/lib/security-validation'
import { notifyAdmins } from '@/lib/admin-email'
import { logActivity, AuditAction } from '@/lib/audit-log'
import { generateDisputeEvidence } from '@/lib/dispute-evidence'
import { getStripe } from '@/lib/stripe-client'
import { paidSince } from '@/lib/plan-payment'
import { maxPlanCents, offerOfPrice, tierAfterCancel } from '@/lib/stripe-plans'
import { BILLING_CYCLE, YEARLY_PLANS, billedBy, newPricingOn, type BillingPeriod, type MeteredPlan } from '@/lib/plan-settings'
import { endPaidYear, movePaidYear, noteBillingYear, periodEnd, startPaidYear, switchPeriod } from '@/lib/plan-moves'
import { refreshBanners } from '@/lib/plan-usage'
import { ENDING, isoDay } from '@/lib/usage-math'
import { TOPUP_KIND, creditTopup, takeBackTopup } from '@/lib/topups'
import type Stripe from 'stripe'
import { randomUUID } from 'crypto'

const getSupabase = (): SupabaseClient =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
}

/** When a cancelled subscription ends, or null while it renews. */
const endOf = (s: Stripe.Subscription): number | null => s.cancel_at ?? (s.cancel_at_period_end ? periodEnd(s) : null)

function ok(data: Record<string, unknown> = { received: true }) {
  return NextResponse.json(data, { headers: SECURITY_HEADERS })
}
function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status, headers: SECURITY_HEADERS })
}

const yearFromNowIso = () => {
  const d = new Date()
  d.setFullYear(d.getFullYear() + 1)
  return d.toISOString()
}

/** The UTC day something happened at Stripe. A message can arrive hours or days later. */
const dayOf = (event: Stripe.Event): string => isoDay(event.created ? new Date(event.created * 1000) : new Date())

/** A first payment, a renewal, or going from monthly to yearly. Not the difference between two plans, which Stripe marks as a part of a period. */
const paysWholePeriod = (invoice: Stripe.Invoice): boolean => invoice.billing_reason !== 'subscription_update'
  || Boolean(invoice.lines?.data.some((line) => line.amount > 0 && line.parent?.subscription_item_details?.proration === false))

/**
 * What a payment that didn't pay for the plan they have now was for, or null when it did.
 * 'difference': moving up a plan; the plan it was added to is still paid for. Going from
 * monthly to yearly is such a change too, but pays for the whole new year.
 * 'earlier period': a newer month or year has been paid since.
 */
async function paidForSomethingElse(paymentIntent: string, subscriptionId: string): Promise<'difference' | 'earlier period' | null> {
  const { data } = await getStripe().invoicePayments.list({ payment: { type: 'payment_intent', payment_intent: paymentIntent }, expand: ['data.invoice'], limit: 1 })
  const invoice = data[0]?.invoice
  if (typeof invoice !== 'object' || !('billing_reason' in invoice)) return null
  if (!paysWholePeriod(invoice)) return 'difference'
  const { data: paid } = await getStripe().invoices.list({ subscription: subscriptionId, status: 'paid', limit: 100 })
  return paid.some((i) => i.id !== invoice.id && i.created > invoice.created && paysWholePeriod(i)) ? 'earlier period' : null
}

/**
 * A refund or chargeback ends what it paid for, and nothing else. Someone who also bought Pro
 * for life keeps that, unless the lifetime purchase is what went back. Null: the plan stays.
 */
async function planAfterRefund(
  user: { email: string | null; planTier: string; billingCycle: string | null; stripeSubscriptionId: string | null; stripePaymentIntentId: string | null },
  payment: string | null,
  by: 'refund' | 'chargeback',
) {
  const lifetime = user.stripePaymentIntentId
  // The marks of a lifetime purchase go too, or a later yearly plan would count as "on top of" it.
  const free = { planTier: 'free', billingCycle: null, subscriptionStatus: null, stripePaymentIntentId: null, loyaltyUpgradeEligible: false }
  if (lifetime && lifetime === payment) return free
  // Something else they once paid for, like a yearly plan that has ended since.
  if (lifetime && payment && ['pro_lifetime', 'pro'].includes(user.planTier)) return null
  if (user.stripeSubscriptionId && YEARLY_PLANS.includes(user.planTier as MeteredPlan)) {
    // Only for refunds, which we make ourselves. A chargeback on it ends the plan like any other.
    const other = by === 'refund' && newPricingOn() && payment
      ? await paidForSomethingElse(payment, user.stripeSubscriptionId) : null
    if (other) {
      const mailed = await notifyAdmins(
        `cookie-banner.ca: ${other === 'difference' ? 'a plan change' : 'an earlier payment'} of ${user.email} was refunded`,
        other === 'difference'
          ? `The payment ${payment} was the difference for moving up a plan. ${user.email} still has the bigger plan. Move the subscription back in Stripe if they should not.`
          : `The payment ${payment} was for an earlier month or year. ${user.email} has paid for a newer one, so they still have their plan and it still renews. Cancel the subscription in Stripe if it should not.`,
      )
      if (!mailed) console.error('[WEBHOOK] A refund needs a look, and the email about it failed:', { payment })
      return null
    }
    const { metadata } = await getStripe().subscriptions.retrieve(user.stripeSubscriptionId)
    // Subscriptions from before the new pricing carry no note; the stored payment says it then.
    if (metadata.cancelTo ? metadata.cancelTo === 'pro_lifetime' : lifetime) {
      return { planTier: 'pro_lifetime', billingCycle: 'one_time', subscriptionStatus: null }
    }
  }
  return free
}

/** Has the plan changed in the year or month that started on this day? Then the payment for it is not one for changing again. */
async function movedSince(supabase: SupabaseClient, accountId: string, yearStart: string): Promise<boolean> {
  const { data, error } = await supabase.from('view_periods').select('allowance, plan_views').eq('account_id', accountId).eq('kind', 'year').eq('starts_on', yearStart).maybeSingle()
  if (error) throw new Error(error.message)
  return Boolean(data && Number(data.allowance) !== Number(data.plan_views))
}

/**
 * Gives an account the plan its subscription has now. A smaller plan counts at once, from
 * `day`. A bigger one counts once the difference is paid: until then nothing changes here,
 * and the message about the payment comes by this way again. The same goes for paying by the
 * year instead of the month, or back: that starts a new period, with a bill for all of it.
 * Returns the plan they have.
 */
async function followPlan(
  supabase: SupabaseClient,
  user: { id: string; email: string | null; planTier: MeteredPlan; billingCycle: string | null; stripePaymentIntentId: string | null },
  current: Stripe.Subscription,
  day: string,
): Promise<MeteredPlan> {
  const price = current.items.data[0]?.price
  const offer = offerOfPrice(price)
  const chosen = offer?.plan ?? null
  // Someone who owns Pro for life never drops below it, whatever they pick at Stripe.
  const plan = chosen === 'starter' && (current.metadata?.cancelTo === 'pro_lifetime' || user.stripePaymentIntentId) ? 'pro_annual' : chosen
  const had = billedBy(user)
  const period = offer?.period ?? had
  const switched = period !== had
  if (current.status !== 'active' || !plan || (plan === user.planTier && !switched) || !YEARLY_PLANS.includes(user.planTier)) return user.planTier
  const up = YEARLY_PLANS.indexOf(plan) > YEARLY_PLANS.indexOf(user.planTier)
  // With the new pricing off, a bigger plan goes as it always did. Another way of paying is new, so that always waits.
  const paid = switched || (up && newPricingOn()) ? await paidSince(getStripe(), current.id, price.id) : { day, year: false }
  const from = paid && (switched || !(paid.year && (await movedSince(supabase, user.id, paid.day)))) ? paid.day : null
  if (!from) {
    console.log('[WEBHOOK] New plan not paid yet, nothing changes:', { userId: user.id, plan, period })
    return user.planTier
  }
  if (switched) await switchPeriod(supabase, user.id, plan, period, current, from)
  else await movePaidYear(supabase, user.id, user.planTier, plan, current, from, period)
  const until = switched ? periodEnd(current) : null
  const { error } = await supabase.from('User').update({
    planTier: plan,
    ...(switched ? { billingCycle: BILLING_CYCLE[period] } : {}),
    ...(until ? { subscriptionEndsAt: new Date(until * 1000).toISOString() } : {}),
  }).eq('id', user.id)
  if (error) throw new Error(error.message)
  // The $49 coupon takes $50 off each bill. On a monthly plan that would make it free for good.
  if (switched && period === 'month' && current.discounts?.length) {
    const mailed = await notifyAdmins(
      `cookie-banner.ca: ${user.email} went to a monthly plan with a discount on it`,
      `Subscription ${current.id} is paid by the month now and still has a discount from its yearly plan. Look at it in Stripe: the lifetime price is for yearly plans only.`,
    )
    if (!mailed) console.error('[WEBHOOK] A monthly plan with a discount needs a look, and the email about it failed:', { subscriptionId: current.id })
  }
  logActivity(user.id, up ? AuditAction.PLAN_UPGRADE : AuditAction.PLAN_DOWNGRADE, null, {
    reason: 'plan_changed', previousPlan: user.planTier, planTier: plan, billingCycle: BILLING_CYCLE[period],
  })
  await refreshBanners(supabase, user.id)
  console.log('[WEBHOOK] Plan changed:', { userId: user.id, plan })
  return plan
}

/** Is the subscription still billed the way this account pays? One we don't know the price of is taken to be. */
const samePeriod = (subscription: Stripe.Subscription, period: BillingPeriod): boolean =>
  (offerOfPrice(subscription.items?.data[0]?.price)?.period ?? period) === period

/** Two payment pages open at once can each sell a plan. Only the last one is known here; the other would go on charging. */
async function warnIfPaidTwice(user: { email: string | null; stripeSubscriptionId: string | null }, bought: string): Promise<void> {
  const old = user.stripeSubscriptionId
  if (!old || old === bought) return
  const status = await getStripe().subscriptions.retrieve(old).then((s) => s.status, (error) => {
    if (error?.code === 'resource_missing') return 'canceled'
    throw error
  })
  if (['canceled', 'incomplete_expired'].includes(status)) return
  const mailed = await notifyAdmins(
    `cookie-banner.ca: ${user.email} pays for two plans`,
    `${user.email} bought ${bought} while ${old} was still running. Their account goes by the new one. Cancel ${old} in Stripe and refund its last payment.`,
  )
  if (!mailed) console.error('[WEBHOOK] Two plans on one account, and the email about it failed:', { old, bought })
}

const newId = () => 'pay_' + randomUUID().replace(/-/g, '').slice(0, 24)

export async function POST(request: NextRequest) {
  const body = await request.text()
  const signature = request.headers.get('stripe-signature')

  if (!signature) {
    console.error('[WEBHOOK] Missing stripe-signature header')
    return fail('Missing signature')
  }

  let event: Stripe.Event
  try {
    event = getStripe().webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!)
  } catch (err) {
    console.error('[WEBHOOK] Signature verification failed:', err)
    return fail('Invalid signature')
  }

  console.log(`[WEBHOOK] Received event: ${event.type} (${event.id})`)
  const supabase = getSupabase()

  try {
    switch (event.type) {

      // ── Checkout completed (one-time OR subscription first payment) ──
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session

        if (session.payment_status !== 'paid') {
          console.error('[WEBHOOK] Payment not completed:', { sessionId: session.id, paymentStatus: session.payment_status })
          return ok()
        }

        if (session.metadata?.kind === TOPUP_KIND) {
          const added = await creditTopup(supabase, session)
          console.log('[WEBHOOK] Top-up:', { sessionId: session.id, added })
          break
        }

        const userId = session.metadata?.userId
        if (!userId) {
          console.error('[WEBHOOK] Missing userId in metadata:', { sessionId: session.id })
          return ok()
        }

        const { data: user, error: userErr } = await supabase
          .from('User')
          .select('id, email, "planTier", "stripeSubscriptionId"')
          .eq('id', userId)
          .single()

        if (userErr) {
          // Transient DB read failure (network/PgBouncer/timeout) on a paid checkout.
          // Return 500 so Stripe retries with backoff — never silently drop the upgrade.
          console.error('[WEBHOOK] User lookup failed:', { sessionId: session.id, userId, error: userErr.message })
          return fail('User lookup failed', 500)
        }

        if (!user) {
          // No error, genuinely no row. Retrying won't help — return 200 to stop retries.
          console.error('[WEBHOOK] User not found:', { sessionId: session.id, userId })
          return ok()
        }

        const billingCycle = session.metadata?.billingCycle || 'one_time'

        if (billingCycle === 'annual' || session.mode === 'subscription') {
          // ── Subscription, by the year or the month ──
          const subscriptionId = session.subscription as string

          // Idempotency: don't reprocess same subscription
          const { data: existingSub } = await supabase
            .from('User')
            .select('id')
            .eq('id', userId)
            .eq('stripeSubscriptionId', subscriptionId)
            .maybeSingle()

          if (existingSub) {
            console.log('[WEBHOOK] Subscription already processed:', { sessionId: session.id, userId })
            return ok({ received: true, message: 'Already processed' })
          }

          const named = session.metadata?.planTier as MeteredPlan
          const plan = YEARLY_PLANS.includes(named) ? named : 'pro_annual'
          const annualAmount = session.amount_total || 0
          // Stripe knows how the plan is billed, and when the paid period starts and ends. The total of views goes by it.
          const bought = newPricingOn() ? await getStripe().subscriptions.retrieve(subscriptionId) : null
          const period = (bought && offerOfPrice(bought.items.data[0]?.price)?.period) ?? billedBy({ billingCycle })
          const annualAmountValidation = validatePaymentAmount(annualAmount, plan === 'pro_annual' && period === 'year' ? undefined : maxPlanCents(plan, period))
          if (!annualAmountValidation.valid) {
            console.error('[WEBHOOK] Invalid annual payment amount:', {
              sessionId: session.id,
              amount: annualAmount,
              error: annualAmountValidation.error,
            })
            return fail('Invalid payment amount')
          }

          if (bought && ['canceled', 'incomplete_expired'].includes(bought.status)) {
            // An old message, sent again after the plan it was about had ended.
            console.log('[WEBHOOK] Subscription is already over, nothing to give:', { sessionId: session.id, userId })
            return ok({ received: true, message: 'Subscription is over' })
          }
          if (bought && user.stripeSubscriptionId) await warnIfPaidTwice(user, subscriptionId)
          if (bought) await startPaidYear(supabase, userId, plan, bought, period)
          const paidUntil = bought && periodEnd(bought)

          const { error: updateErr } = await supabase
            .from('User')
            .update({
              planTier: plan,
              billingCycle: BILLING_CYCLE[period],
              subscriptionStatus: 'active',
              stripeSubscriptionId: subscriptionId,
              stripeCustomerId: session.customer as string,
              upgradedAt: new Date().toISOString(),
              subscriptionEndsAt: paidUntil ? new Date(paidUntil * 1000).toISOString() : yearFromNowIso(),
              featureFreezeDate: null,
              // Stays on for people who own Pro for life: it is what tells them apart from other yearly plans.
              loyaltyUpgradeEligible: session.metadata?.cancelTo === 'pro_lifetime',
            })
            .eq('id', userId)

          if (updateErr) {
            console.error('[WEBHOOK] User update failed (annual):', { userId, error: updateErr.message })
            return NextResponse.json({ error: 'User update failed' }, { status: 500, headers: SECURITY_HEADERS })
          }

          const { error: payErr } = await supabase
            .from('Payment')
            .insert({
              id: newId(),
              userId,
              amount: session.amount_total || 0,
              currency: session.currency || 'usd',
              status: 'succeeded',
              planTier: plan,
              paymentType: 'subscription',
              stripeSessionId: session.id,
              stripePaymentIntentId: (session.payment_intent as string) || null,
              stripeCustomerId: session.customer as string,
            })

          if (payErr) {
            // Non-fatal: user is upgraded, just log Payment row failure (likely duplicate retry).
            console.warn('[WEBHOOK] Payment row insert failed (annual):', { userId, error: payErr.message })
          }

          logActivity(userId, AuditAction.PLAN_UPGRADE, null, {
            planTier: plan,
            billingCycle: BILLING_CYCLE[period],
            amount: (session.amount_total || 0) / 100,
            stripeSessionId: session.id,
          })

          if (newPricingOn()) await refreshBanners(supabase, userId)
          // This message can come after they already moved to another plan. If that one is paid, they get it now.
          if (bought) await followPlan(supabase, { id: userId, email: user.email, planTier: plan, billingCycle: BILLING_CYCLE[period], stripePaymentIntentId: null }, bought, dayOf(event))
          console.log('[WEBHOOK] User upgraded to a paid plan:', { userId, plan, period, email: user.email })

        } else {
          // ── One-time payment ──
          const amount = session.amount_total || 0
          const amountValidation = validatePaymentAmount(amount)
          if (!amountValidation.valid) {
            console.error('[WEBHOOK] Invalid payment amount:', { sessionId: session.id, amount })
            return fail('Invalid payment amount')
          }

          // Idempotency: same paymentIntent already attached to this user
          const { data: existingPayment } = await supabase
            .from('User')
            .select('id')
            .eq('id', userId)
            .eq('stripePaymentIntentId', session.payment_intent as string)
            .maybeSingle()

          if (existingPayment) {
            console.log('[WEBHOOK] Payment already processed:', { sessionId: session.id, userId })
            return ok({ received: true, message: 'Already processed' })
          }

          // A refund takes the payment off the user, so an old event sent again is recognised here.
          const { data: recorded } = await supabase
            .from('Payment')
            .select('id')
            .eq('stripeSessionId', session.id)
            .maybeSingle()

          if (recorded) {
            console.log('[WEBHOOK] Payment already recorded:', { sessionId: session.id, userId })
            return ok({ received: true, message: 'Already processed' })
          }

          if (user.planTier === 'pro_annual') {
            console.warn('[WEBHOOK] User already on annual, skipping one-time:', { userId })
            return ok({ received: true, message: 'User already on annual' })
          }

          if (user.planTier !== 'free') {
            console.warn('[WEBHOOK] User already upgraded:', { userId, currentPlan: user.planTier })
            return ok({ received: true, message: 'User already upgraded' })
          }

          const { error: updateErr } = await supabase
            .from('User')
            .update({
              planTier: 'pro_lifetime',
              billingCycle: 'one_time',
              upgradedAt: new Date().toISOString(),
              stripeCustomerId: session.customer as string,
              stripePaymentIntentId: session.payment_intent as string,
              featureFreezeDate: new Date().toISOString(),
              loyaltyUpgradeEligible: true,
            })
            .eq('id', userId)

          if (updateErr) {
            console.error('[WEBHOOK] User update failed (one-time):', { userId, error: updateErr.message })
            return NextResponse.json({ error: 'User update failed' }, { status: 500, headers: SECURITY_HEADERS })
          }

          const { error: payErr } = await supabase
            .from('Payment')
            .insert({
              id: newId(),
              userId,
              amount,
              currency: session.currency || 'usd',
              status: 'succeeded',
              planTier: 'pro_lifetime',
              paymentType: 'one_time',
              stripeSessionId: session.id,
              stripePaymentIntentId: session.payment_intent as string,
              stripeCustomerId: session.customer as string,
            })

          if (payErr) {
            console.warn('[WEBHOOK] Payment row insert failed (one-time):', { userId, error: payErr.message })
          }

          logActivity(userId, AuditAction.PLAN_UPGRADE, null, {
            planTier: 'pro_lifetime',
            billingCycle: 'one_time',
            amount: amount / 100,
            stripeSessionId: session.id,
          })

          console.log('[WEBHOOK] User upgraded to pro_lifetime:', { userId, email: user.email, amount: amount / 100 })
        }

        break
      }

      // ── Subscription renewal (invoice paid after first payment) ──
      case 'invoice.paid': {
        // Stripe API 2025-04-30.basil (and later) restructured the Invoice object:
        //  - `invoice.subscription` was REMOVED; the subscription now lives at
        //    `invoice.parent.subscription_details.subscription` (string ID or expanded object).
        //  - `invoice.payment_intent` was REMOVED with no direct 1:1 replacement.
        // We can't see the Dashboard endpoint's API version from code, so read version-agnostically:
        // prefer the new location, fall back to the old one (works for both payload shapes).
        const invoice = event.data.object as Stripe.Invoice & {
          subscription?: string | Stripe.Subscription
        }

        const rawSub = invoice.subscription ?? invoice.parent?.subscription_details?.subscription
        const subscriptionId = typeof rawSub === 'string' ? rawSub : rawSub?.id
        if (!subscriptionId) break

        if (invoice.billing_reason === 'subscription_create') {
          console.log('[WEBHOOK] Skipping initial subscription invoice:', { invoiceId: invoice.id })
          break
        }

        const { data: renewalUser } = await supabase
          .from('User')
          .select('id, email, "planTier", "billingCycle", "subscriptionStatus", "stripePaymentIntentId"')
          .eq('stripeSubscriptionId', subscriptionId)
          .maybeSingle()

        if (!renewalUser) {
          console.error('[WEBHOOK] No user for subscription renewal:', { subscriptionId })
          break
        }

        const planChange = invoice.billing_reason === 'subscription_update'
        // A late payment doesn't move the year: Stripe says when it ends, not the day it was paid.
        const paidFor = newPricingOn() ? await getStripe().subscriptions.retrieve(subscriptionId) : null
        const renewed = planChange ? null : paidFor
        const payingBy = billedBy(renewalUser)
        if (renewed && !YEARLY_PLANS.includes(renewalUser.planTier) && invoice.amount_paid > 0) {
          // Refunded by hand, and the subscription was left running. Each renewal is money for nothing.
          const mailed = await notifyAdmins(
            `cookie-banner.ca: ${renewalUser.email} was charged without having a plan`,
            `Subscription ${subscriptionId} was billed again, but ${renewalUser.email} has no paid plan any more. Cancel it in Stripe and refund invoice ${invoice.id}.`,
          )
          if (!mailed) console.error('[WEBHOOK] Charged without a plan, and the email about it failed:', { subscriptionId })
        }
        if (renewed && samePeriod(renewed, payingBy)) await noteBillingYear(supabase, renewalUser.id, renewed, payingBy, true)
        // The payment a move to a bigger plan was waiting for, on its own or with the renewal.
        if (paidFor) renewalUser.planTier = await followPlan(supabase, renewalUser, paidFor, dayOf(event))
        const renewedUntil = renewed && periodEnd(renewed)
        // An old message about an earlier bill says nothing about the one that is still open.
        const stillOwes = paidFor !== null && ['past_due', 'unpaid'].includes(paidFor.status)
        await supabase
          .from('User')
          .update({
            // A payment doesn't undo a cancellation: only customer.subscription.updated says it was turned back on.
            ...(renewalUser.subscriptionStatus === ENDING || stillOwes ? {} : {
              subscriptionStatus: 'active',
              // Paying the difference for a bigger plan doesn't move the renewal date.
              ...(planChange ? {} : { subscriptionEndsAt: renewedUntil ? new Date(renewedUntil * 1000).toISOString() : yearFromNowIso() }),
            }),
          })
          .eq('id', renewalUser.id)

        await supabase
          .from('Payment')
          .insert({
            id: newId(),
            userId: renewalUser.id,
            amount: invoice.amount_paid || 0,
            currency: invoice.currency || 'usd',
            status: 'succeeded',
            planTier: YEARLY_PLANS.includes(renewalUser.planTier) ? renewalUser.planTier : 'pro_annual',
            paymentType: planChange ? 'subscription_update' : 'subscription_renewal',
            stripeSessionId: invoice.id,
            // `invoice.payment_intent` no longer reliably exists on basil+ payloads (see comment above).
            // Best-effort read; this only populates a nullable column, so null is acceptable.
            stripePaymentIntentId: typeof (invoice as any).payment_intent === 'string'
              ? (invoice as any).payment_intent
              : null,
            stripeCustomerId: invoice.customer as string,
          })

        logActivity(renewalUser.id, AuditAction.PLAN_UPGRADE, null, {
          reason: planChange ? 'subscription_update' : 'subscription_renewal',
          amount: (invoice.amount_paid || 0) / 100,
        })

        console.log('[WEBHOOK] Subscription renewed:', { userId: renewalUser.id, email: renewalUser.email })
        break
      }

      // ── Subscription status changes ──
      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription

        const { data: subUser } = await supabase
          .from('User')
          .select('id, email, "planTier", "billingCycle", "stripePaymentIntentId", "subscriptionStatus"')
          .eq('stripeSubscriptionId', subscription.id)
          .maybeSingle()

        if (!subUser) {
          console.error('[WEBHOOK] No user for subscription update:', { subscriptionId: subscription.id })
          break
        }

        const newStatus = subscription.status === 'active' ? 'active'
          : subscription.status === 'past_due' ? 'past_due'
          : subscription.status === 'canceled' ? 'canceled'
          : null

        if (newStatus) {
          // Cancelled, or turned back on. Events can arrive out of order, so ask Stripe which it is now.
          const cancelTouched = endOf(subscription) !== null || subUser.subscriptionStatus === ENDING
          const latest = (cancelTouched || newPricingOn()) && newStatus !== 'canceled' ? await getStripe().subscriptions.retrieve(subscription.id) : null
          // An old event that arrives after the plan is over changes nothing.
          if (latest?.status === 'canceled') break
          // Going from monthly to yearly or back waits for its payment, and so do its dates.
          const same = latest !== null && samePeriod(latest, billedBy(subUser))
          if (latest && same) await noteBillingYear(supabase, subUser.id, latest, billedBy(subUser))
          const ends = latest ? endOf(latest) : null
          const renews = latest && !ends && same ? periodEnd(latest) : null
          const { error } = await supabase
            .from('User')
            .update({
              subscriptionStatus: ends ? ENDING : newStatus,
              ...(ends || renews ? { subscriptionEndsAt: new Date((ends ?? renews)! * 1000).toISOString() } : {}),
            })
            .eq('id', subUser.id)
          if (error) throw new Error(error.message)
          console.log('[WEBHOOK] Subscription status updated:', { userId: subUser.id, status: ends ? ENDING : newStatus })
        }

        // Moved to another plan, or to paying by the year or the month. A refunded account has no paid plan and stays put.
        const known = offerOfPrice(subscription.items?.data[0]?.price)
        if (newStatus === 'active' && known && (known.plan !== subUser.planTier || known.period !== billedBy(subUser)) && YEARLY_PLANS.includes(subUser.planTier)) {
          // Events can arrive out of order, so ask Stripe what the plan is now.
          await followPlan(supabase, subUser, await getStripe().subscriptions.retrieve(subscription.id), dayOf(event))
        }
        break
      }

      // ── Subscription canceled/expired ──
      case 'customer.subscription.deleted': {
        const deletedSub = event.data.object as Stripe.Subscription

        const { data: deletedSubUser } = await supabase
          .from('User')
          .select('id, email, "planTier"')
          .eq('stripeSubscriptionId', deletedSub.id)
          .maybeSingle()

        if (!deletedSubUser) {
          console.error('[WEBHOOK] No user for deleted subscription:', { subscriptionId: deletedSub.id })
          break
        }

        // Refunded or charged back before the subscription ended: the plan is already gone,
        // and ending the subscription must not hand Pro back.
        if (!YEARLY_PLANS.includes(deletedSubUser.planTier)) {
          const { error } = await supabase.from('User').update({ subscriptionStatus: 'canceled' }).eq('id', deletedSubUser.id)
          if (error) throw new Error(error.message)
          console.log('[WEBHOOK] Subscription canceled, plan had already ended:', { userId: deletedSubUser.id })
          break
        }

        const newPlan = tierAfterCancel(deletedSub.metadata, deletedSubUser.planTier)
        await endPaidYear(supabase, deletedSubUser.id, dayOf(event), newPlan)
        const { error: cancelErr } = await supabase
          .from('User')
          .update(newPlan === 'pro_lifetime'
            ? {
                planTier: 'pro_lifetime',
                billingCycle: 'one_time',
                subscriptionStatus: 'canceled',
                featureFreezeDate: new Date().toISOString(),
                loyaltyUpgradeEligible: true,
              }
            : { planTier: 'free', billingCycle: null, subscriptionStatus: 'canceled', subscriptionEndsAt: null })
          .eq('id', deletedSubUser.id)
        if (cancelErr) throw new Error(cancelErr.message)

        logActivity(deletedSubUser.id, AuditAction.PLAN_DOWNGRADE, null, {
          reason: 'subscription_canceled',
          previousPlan: deletedSubUser.planTier,
          newPlan,
        })

        console.log('[WEBHOOK] Subscription canceled:', {
          newPlan,
          userId: deletedSubUser.id,
          email: deletedSubUser.email,
        })
        break
      }

      case 'payment_intent.succeeded': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent
        console.log('[WEBHOOK] Payment succeeded:', { paymentIntentId: paymentIntent.id, amount: paymentIntent.amount / 100 })
        break
      }

      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent
        console.error('[WEBHOOK] Payment failed:', { paymentIntentId: paymentIntent.id, error: paymentIntent.last_payment_error?.message })
        break
      }

      case 'charge.refunded': {
        const charge = event.data.object as Stripe.Charge
        const refundCustomerId = charge.customer as string | null

        // A payment's metadata is copied to its charge. Views come back off the balance; the plan stays.
        if (charge.metadata?.kind === TOPUP_KIND) {
          await takeBackTopup(supabase, charge.payment_intent as string, charge.amount_refunded, charge.amount)
          console.log('[WEBHOOK] Top-up refunded:', { chargeId: charge.id })
          break
        }

        if (!refundCustomerId) {
          console.error('[WEBHOOK] No customer ID on refunded charge:', charge.id)
          break
        }

        const fullyRefunded = charge.refunded === true || charge.amount_refunded >= charge.amount

        if (!fullyRefunded) {
          console.log('[WEBHOOK] Partial refund — no downgrade:', {
            chargeId: charge.id,
            amountRefunded: charge.amount_refunded,
            amount: charge.amount,
          })
          break
        }

        const { data: refundUser, error: refundFindErr } = await supabase
          .from('User')
          .select('id, email, "planTier", "billingCycle", "stripeSubscriptionId", "stripePaymentIntentId"')
          .eq('stripeCustomerId', refundCustomerId)
          .maybeSingle()

        // Not being able to look is not the same as nobody: failing makes Stripe send it again.
        if (refundFindErr) throw new Error(refundFindErr.message)
        if (!refundUser) {
          console.error('[WEBHOOK] No user found for refund customer:', refundCustomerId)
          break
        }

        const after = await planAfterRefund(refundUser, charge.payment_intent as string | null, 'refund')
        if (!after) {
          console.log('[WEBHOOK] Refund of something else, plan stays:', { userId: refundUser.id, chargeId: charge.id })
          break
        }
        if (refundUser.planTier !== 'free') await endPaidYear(supabase, refundUser.id, dayOf(event), after.planTier === 'free' ? 'free' : 'pro_lifetime')
        const { error: refundErr } = await supabase
          .from('User')
          .update(after)
          .eq('id', refundUser.id)
        if (refundErr) throw new Error(refundErr.message)

        await supabase
          .from('Payment')
          .update({ status: 'refunded' })
          .eq('userId', refundUser.id)
          .eq('stripeCustomerId', refundCustomerId)
          .eq('status', 'succeeded')

        logActivity(refundUser.id, AuditAction.PLAN_DOWNGRADE, null, {
          reason: 'refund',
          chargeId: charge.id,
          amount: charge.amount_refunded / 100,
        })

        console.log('[WEBHOOK] User downgraded due to refund:', { userId: refundUser.id, email: refundUser.email })
        break
      }

      case 'charge.dispute.created': {
        const dispute = event.data.object as Stripe.Dispute
        // A dispute says which payment it is about, not whose it is or what it was for. When
        // Stripe can't be asked, this fails and Stripe sends the message again.
        const disputedPayment = dispute.payment_intent as string | null
        const disputed = disputedPayment ? await getStripe().paymentIntents.retrieve(disputedPayment) : null
        if (disputedPayment && disputed?.metadata?.kind === TOPUP_KIND) {
          await takeBackTopup(supabase, disputedPayment, 1, 1)
          console.log('[WEBHOOK] Top-up disputed:', { disputeId: dispute.id })
          break
        }
        const disputeCustomerId = typeof disputed?.customer === 'string' ? disputed.customer : disputed?.customer?.id

        if (!disputeCustomerId && !disputedPayment) {
          console.error('[WEBHOOK] No customer or payment on dispute:', dispute.id)
          break
        }

        // A purchase paid once can be without a customer at Stripe. Then the account has the payment.
        const { data: disputeUser, error: disputeFindErr } = await supabase
          .from('User')
          .select('id, email, "planTier", "billingCycle", "stripeSubscriptionId", "stripePaymentIntentId"')
          .eq(disputeCustomerId ? 'stripeCustomerId' : 'stripePaymentIntentId', disputeCustomerId || disputedPayment!)
          .maybeSingle()

        if (disputeFindErr) throw new Error(disputeFindErr.message)
        if (!disputeUser) {
          console.error('[WEBHOOK] No user found for dispute:', dispute.id)
          break
        }

        const afterDispute = await planAfterRefund(disputeUser, disputedPayment, 'chargeback')
        if (afterDispute) {
          if (disputeUser.planTier !== 'free') await endPaidYear(supabase, disputeUser.id, dayOf(event), afterDispute.planTier === 'free' ? 'free' : 'pro_lifetime')
          const { error: disputeErr } = await supabase
            .from('User')
            .update(afterDispute)
            .eq('id', disputeUser.id)
          if (disputeErr) throw new Error(disputeErr.message)
        }

        const disputedPayments = supabase
          .from('Payment')
          .update({ status: 'disputed' })
          .eq('userId', disputeUser.id)
          .eq('status', 'succeeded')
        await (disputeCustomerId ? disputedPayments.eq('stripeCustomerId', disputeCustomerId) : disputedPayments)

        if (afterDispute) logActivity(disputeUser.id, AuditAction.PLAN_DOWNGRADE, null, {
          reason: 'dispute',
          disputeId: dispute.id,
          amount: dispute.amount / 100,
        })

        try {
          const evidence = disputeCustomerId && await generateDisputeEvidence(disputeCustomerId)
          if (evidence) {
            console.log('[WEBHOOK] Dispute evidence generated. Review at /api/admin/dispute-evidence?customerId=' + disputeCustomerId)
          }
        } catch (evidenceError) {
          console.error('[WEBHOOK] Failed to generate dispute evidence:', evidenceError)
        }

        console.log('[WEBHOOK] Chargeback handled:', { userId: disputeUser.id, email: disputeUser.email })
        break
      }

      default:
        console.log('[WEBHOOK] Unhandled event type:', event.type)
    }

    return ok()
  } catch (error) {
    console.error('[WEBHOOK] Processing error:', {
      eventId: event.id,
      eventType: event.type,
      error: error instanceof Error ? error.message : 'Unknown error',
    })
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500, headers: SECURITY_HEADERS })
  }
}
