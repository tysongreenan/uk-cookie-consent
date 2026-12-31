/** What the billing page shows from Stripe, and the steps it can start. Only ever for the person who holds the plan. */
import type { SupabaseClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'
import { YEARLY_PLANS, type BillingPeriod, type MeteredPlan } from '@/lib/plan-settings'
import { periodEnd } from '@/lib/plan-moves'
import { owedBill } from '@/lib/plan-payment'
import { usageViewer } from '@/lib/plan-usage'
import { BILLING_PATH, doneUrl, freeToChange, mustAllow, openStep, waitingMove } from '@/lib/stripe-portal'
import { offerOfPrice, tierAfterCancel, type FallbackTier, type Offer } from '@/lib/stripe-plans'
import { isoDay } from '@/lib/usage-math'

export interface Money { cents: number; currency: string }
export interface Card { brand: string; /** Null for something that isn't a card, like Link. */ last4: string | null; month: number; year: number }
export interface Receipt extends Money { id: string; on: string; what: string; url: string | null }
export interface Billing {
  /** There is a plan at Stripe that is billed again and again. Null: none, or one set up by hand. */
  plan: {
    /** Null when its price isn't one of ours. */
    offer: Offer | null
    /** Before tax, discounts taken off. Null when only the settings can say. */
    price: (Money & { every: BillingPeriod }) | null
    next: (Money & { on: string; /** Other than the price: tax was added, or they had credit. */ why: 'tax' | 'credit' | null }) | null
    /** The last day that is billed for now. */
    until: string | null
    card: Card | null
    /** Cancelled: the day it ends. */
    ends: string | null
    /** What is left when it ends. */
    then: FallbackTier
    /** A smaller plan, or paying by the month, that starts later. */
    waiting: { offer: Offer | null; on: string } | null
    /** A discount made for this price might not fit another way of paying. */
    discounted: boolean
    owed: (Money & { url: string; on: string; /** For a move to another plan, not for the plan itself. */ change: boolean }) | null
  } | null
  /** Newest first. */
  receipts: Receipt[]
}

type Db = Pick<SupabaseClient, 'from'>
type Refusal = { error: string; status: number }
const refuse = (error: string, status = 400): Refusal => ({ error, status })
const day = (seconds: number): string => isoDay(new Date(seconds * 1000))
const idOf = (value: string | { id: string } | null | undefined) => (typeof value === 'string' ? value : value?.id)

/** The account's Stripe ids, or a refusal for anyone who isn't the one who pays. */
async function payer(supabase: Db, userId: string) {
  const viewer = await usageViewer(supabase, userId)
  if (viewer.access !== 'owner') return refuse(`This workspace runs on ${viewer.ownerName || 'its owner'}'s plan, so only they can see and change billing.`, 403)
  const { data, error } = await supabase.from('User').select('planTier, stripeCustomerId, stripeSubscriptionId').eq('id', userId).single()
  if (error || !data) throw new Error(error?.message || 'account not found')
  return data as { planTier: string; stripeCustomerId: string | null; stripeSubscriptionId: string | null }
}

/** The subscription behind the plan they have, or null. One that was left running after a refund isn't their plan. */
async function subscriptionOf(stripe: Stripe, user: { planTier: string; stripeSubscriptionId: string | null }): Promise<Stripe.Subscription | null> {
  const paid = YEARLY_PLANS.includes(user.planTier as MeteredPlan) || user.planTier === 'enterprise'
  if (!paid || !user.stripeSubscriptionId) return null
  const found = await stripe.subscriptions
    .retrieve(user.stripeSubscriptionId, { expand: ['default_payment_method', 'customer.invoice_settings.default_payment_method'] })
    .catch((error) => {
      if (error?.code === 'resource_missing') return null
      throw error
    })
  return found && !['canceled', 'incomplete_expired'].includes(found.status) ? found : null
}

function cardOf(subscription: Stripe.Subscription): Card | null {
  const { customer } = subscription
  const method = subscription.default_payment_method ?? (typeof customer === 'object' && !customer.deleted ? customer.invoice_settings?.default_payment_method : null)
  if (!method || typeof method === 'string') return null
  return method.card
    ? { brand: method.card.brand, last4: method.card.last4, month: method.card.exp_month, year: method.card.exp_year }
    : { brand: method.type, last4: null, month: 0, year: 0 }
}

/** The next bill as Stripe will make it: with tax, discounts and credit. Null when Stripe can't say. */
async function nextBill(stripe: Stripe, subscription: Stripe.Subscription, price: Stripe.Price) {
  // Asked by subscription, Stripe leaves out what a schedule changes.
  const schedule = idOf(subscription.schedule)
  const preview = await stripe.invoices.createPreview(schedule ? { schedule } : { subscription: subscription.id }).catch((error) => {
    if (error?.type !== 'StripeInvalidRequestError') throw error
    return null
  })
  // A preview of another plan than the one that is billed next says nothing.
  if (!preview?.lines.data.some((line) => line.pricing?.price_details?.price === price.id)) return null
  const beforeTax = preview.total_excluding_tax ?? preview.total
  const plain = preview.lines.data.every((line) => line.pricing?.price_details?.price === price.id && !line.parent?.subscription_item_details?.proration)
  return {
    cents: preview.amount_due, currency: preview.currency, beforeTax: plain ? beforeTax : null,
    why: preview.amount_due < preview.total ? 'credit' as const : preview.total > beforeTax ? 'tax' as const : null,
  }
}

async function planOf(stripe: Stripe, subscription: Stripe.Subscription, tier: string): Promise<NonNullable<Billing['plan']>> {
  const { price } = subscription.items.data[0]
  const until = periodEnd(subscription)
  const endsAt = subscription.cancel_at ?? (subscription.cancel_at_period_end ? until : null)
  const [bill, waiting] = await Promise.all([owedBill(stripe, subscription.id), waitingMove(stripe, subscription)])
  const every = price.recurring?.interval_count === 1 && (price.recurring.interval === 'month' || price.recurring.interval === 'year') ? price.recurring.interval : null
  // While a bill is open or the plan ends, what Stripe would charge next isn't what they should look at.
  const due = waiting?.price ?? price
  const upcoming = endsAt || bill ? null : await nextBill(stripe, subscription, due)
  const cents = upcoming && !waiting ? upcoming.beforeTax : subscription.discounts?.length ? null : price.unit_amount
  return {
    offer: offerOfPrice(price),
    price: every && cents !== null ? { cents, currency: price.currency, every } : null,
    next: endsAt || bill || !until ? null
      : upcoming ? { cents: upcoming.cents, currency: upcoming.currency, on: day(until), why: upcoming.why }
        : due.unit_amount !== null ? { cents: due.unit_amount, currency: due.currency, on: day(until), why: null } : null,
    until: until ? day(until) : null,
    card: cardOf(subscription),
    ends: endsAt ? day(endsAt) : null,
    then: tierAfterCancel(subscription.metadata, tier),
    waiting: waiting && !endsAt ? { offer: offerOfPrice(waiting.price), on: waiting.on } : null,
    discounted: Boolean(subscription.discounts?.length),
    owed: bill?.hosted_invoice_url
      ? { cents: bill.amount_remaining, currency: bill.currency, url: bill.hosted_invoice_url, on: day(bill.created), change: bill.billing_reason === 'subscription_update' } : null,
  }
}

/** "1 × Pro (at $99.00 / year)" becomes "Pro". */
function receiptFor(invoice: Stripe.Invoice): string {
  if (invoice.billing_reason === 'subscription_update') return 'Plan change'
  const described = invoice.lines.data[0]?.description?.replace(/^1 × /, '').replace(/ \(at .*\)$/, '').replace(/ — /g, ', ')
  return described || (invoice.billing_reason?.startsWith('subscription') ? 'Plan' : 'Payment')
}

async function receiptsOf(stripe: Stripe, customer: string): Promise<Receipt[]> {
  const { data } = await stripe.invoices.list({ customer, status: 'paid', limit: 100 })
  return data.map((invoice) => ({
    id: invoice.id!, on: day(invoice.status_transitions?.paid_at ?? invoice.created), what: receiptFor(invoice),
    cents: invoice.amount_paid, currency: invoice.currency, url: invoice.hosted_invoice_url ?? null,
  }))
}

export async function loadBilling(supabase: Db, stripe: Stripe, userId: string): Promise<Billing | Refusal> {
  const user = await payer(supabase, userId)
  if ('error' in user) return user
  const [subscription, receipts] = await Promise.all([
    subscriptionOf(stripe, user),
    user.stripeCustomerId ? receiptsOf(stripe, user.stripeCustomerId) : [],
  ])
  return { plan: subscription && await planOf(stripe, subscription, user.planTier), receipts }
}

// ── Steps ───────────────────────────────────────────────────────────

/** 'card-used': back from changing the card. 'keep': don't cancel after all. 'stay': call off a move that is waiting. */
export const STEPS = ['card', 'card-used', 'cancel', 'keep', 'stay'] as const
export type BillingStep = (typeof STEPS)[number]

/** A page of Stripe's to go to, or `done` when there was nothing to ask. */
export async function takeStep({ supabase, stripe, userId, step, baseUrl }: {
  supabase: Db; stripe: Stripe; userId: string; step: BillingStep; baseUrl: string
}): Promise<{ url: string } | { done: true } | Refusal> {
  const user = await payer(supabase, userId)
  if ('error' in user) return user
  const subscription = await subscriptionOf(stripe, user)
  const customer = idOf(subscription?.customer)
  if (!subscription || !customer) return refuse('There is no running plan here. Reload this page to see what you have.', 409)
  const backTo = `${baseUrl}${BILLING_PATH}`
  const schedule = idOf(subscription.schedule)
  const ending = subscription.cancel_at_period_end || Boolean(subscription.cancel_at)

  switch (step) {
    case 'card':
      return { url: await openStep(stripe, { portal: await mustAllow(stripe, 'card'), customer, flow: { type: 'payment_method_update' }, backTo, done: doneUrl(baseUrl, 'card') }) }

    // Stripe's step changes the customer's card, but a plan bought through checkout has its own, which goes first.
    case 'card-used': {
      const chosen = typeof subscription.customer === 'object' && !subscription.customer.deleted ? idOf(subscription.customer.invoice_settings?.default_payment_method) : undefined
      if (!chosen) return { done: true }
      if (subscription.default_payment_method && idOf(subscription.default_payment_method) !== chosen) {
        await stripe.subscriptions.update(subscription.id, { default_payment_method: chosen })
      }
      // A move that is waiting would bring the old card back.
      if (schedule) {
        const { phases } = await stripe.subscriptionSchedules.update(schedule, { default_settings: { default_payment_method: chosen } })
        // A phase's own card goes before that. Better to say it didn't work than to charge the old one later.
        if (phases.some((phase) => phase.default_payment_method && idOf(phase.default_payment_method) !== chosen && phase.end_date * 1000 > Date.now())) throw new Error(`schedule ${schedule} has a card of its own`)
      }
      return { done: true }
    }

    case 'cancel':
      if (ending) return refuse('Your plan is already set to end. Reload this page to see when.', 409)
      // Stripe would go on trying the card for it after the plan was cancelled.
      if (await owedBill(stripe, subscription.id)) return refuse('There is a bill to pay first. To cancel without paying it, email support@cookie-banner.ca.', 409)
      if (!(await freeToChange(stripe, subscription))) return refuse('A change to your plan is waiting. Call that off first, or email support@cookie-banner.ca.', 409)
      return { url: await openStep(stripe, { portal: await mustAllow(stripe, 'cancel'), customer, flow: { type: 'subscription_cancel', subscription_cancel: { subscription: subscription.id } }, backTo, done: doneUrl(baseUrl, 'cancel') }) }

    case 'keep':
      if (subscription.cancel_at_period_end) await stripe.subscriptions.update(subscription.id, { cancel_at_period_end: false })
      else if (subscription.cancel_at) await stripe.subscriptions.update(subscription.id, { cancel_at: '' })
      return { done: true }

    // Lets go of the plan for later. The subscription itself goes on as it is.
    case 'stay':
      if (schedule) await stripe.subscriptionSchedules.release(schedule)
      return { done: true }
  }
}
