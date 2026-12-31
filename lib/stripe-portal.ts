/** Opening one step of Stripe's billing page, and only while Stripe is set to do what our own page promised. */
import type Stripe from 'stripe'
import { isoDay } from '@/lib/usage-math'

export const BILLING_PATH = '/dashboard/billing'
/** What someone comes back from. The billing page says it, once Stripe agrees. */
export type Done = 'card' | 'cancel' | 'change'
export const doneUrl = (baseUrl: string, done: Done): string => `${baseUrl}${BILLING_PATH}?done=${done}`

type Portal = Pick<Stripe, 'billingPortal'>
type Features = Stripe.BillingPortal.Configuration.Features
/** 'up' also covers from paying by the month to by the year. */
export type Step = 'card' | 'cancel' | 'up' | 'smaller' | 'monthly'

const waits = (f: Features, type: 'decreasing_item_amount' | 'shortening_interval') =>
  f.subscription_update.enabled && f.subscription_update.schedule_at_period_end?.conditions.some((c) => c.type === type)
const RULES: Record<Step, [(f: Features) => boolean | undefined, string]> = {
  card: [(f) => f.payment_method_update.enabled, 'does not let customers change their card'],
  // We say the plan stays until the end of what they paid for, so ending it at once would be a broken promise.
  cancel: [(f) => f.subscription_cancel.enabled && f.subscription_cancel.mode === 'at_period_end', 'does not cancel at the end of the period'],
  // The bigger plan waits for its bill, so without a bill right away they would wait until the renewal.
  up: [(f) => f.subscription_update.proration_behavior === 'always_invoice', 'does not charge for a bigger plan right away'],
  smaller: [(f) => waits(f, 'decreasing_item_amount'), 'does not wait with a smaller plan until the end of the period'],
  monthly: [(f) => waits(f, 'shortening_interval'), 'does not wait with paying by the month until the end of the year'],
}

/** Marks the portal settings that are only for our own steps: metadata `site` = this. */
export const PORTAL_SITE = 'cookie-banner'

/** Our own settings when they exist, else the account's default ones, which are shared with everything else that opens the portal. */
async function portalSettings(stripe: Portal): Promise<Stripe.BillingPortal.Configuration | undefined> {
  const { data } = await stripe.billingPortal.configurations.list({ active: true, limit: 100 })
  return data.find((c) => c.metadata?.site === PORTAL_SITE) ?? data.find((c) => c.is_default)
}

/** The settings to open this step with. Throws when Stripe's portal would do something else than we say. */
export async function mustAllow(stripe: Portal, step: Step): Promise<string> {
  const portal = await portalSettings(stripe)
  const [allows, problem] = RULES[step]
  if (!portal || !allows(portal.features)) throw new Error(`Stripe's portal ${problem}. Not opening it.`)
  return portal.id
}

/** `portal`: what mustAllow gave. `backTo`: where someone lands who didn't finish. */
export async function openStep(stripe: Portal, { portal, customer, flow, backTo, done }: {
  portal: string; customer: string; flow: Omit<Stripe.BillingPortal.SessionCreateParams.FlowData, 'after_completion'>; backTo: string; done: string
}): Promise<string> {
  const session = await stripe.billingPortal.sessions.create({
    configuration: portal, customer, return_url: backTo, flow_data: { ...flow, after_completion: { type: 'redirect', redirect: { return_url: done } } },
  })
  return session.url
}

const idOf = (value: string | { id: string } | null | undefined) => (typeof value === 'string' ? value : value?.id)

/** The part of a schedule that hasn't started, or null when none is left. */
async function laterOf(stripe: Stripe, id: string) {
  const { phases } = await stripe.subscriptionSchedules.retrieve(id, { expand: ['phases.items.price'] })
  return phases.find((phase) => phase.start_date * 1000 > Date.now()) ?? null
}

/** Another plan, or paying another way, that starts later. Stripe keeps a move that waits for the end of the period in a schedule. */
export async function waitingMove(stripe: Stripe, subscription: Stripe.Subscription): Promise<{ price: Stripe.Price; on: string } | null> {
  const id = idOf(subscription.schedule)
  const later = id ? await laterOf(stripe, id) : null
  const price = later?.items[0]?.price
  return later && typeof price === 'object' && !price.deleted && price.id !== subscription.items.data[0]?.price.id
    ? { price, on: isoDay(new Date(later.start_date * 1000)) } : null
}

/**
 * Whether the plan can be changed or cancelled now. A schedule can stay on the plan after its
 * move was made, and Stripe then still refuses other changes, so one with nothing left to do is let go.
 */
export async function freeToChange(stripe: Stripe, subscription: Stripe.Subscription): Promise<boolean> {
  const id = idOf(subscription.schedule)
  if (!id) return true
  if (await laterOf(stripe, id)) return false
  await stripe.subscriptionSchedules.release(id)
  return true
}
