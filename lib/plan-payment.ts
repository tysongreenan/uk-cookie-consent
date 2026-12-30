/**
 * Has a move to a bigger plan been paid for? Stripe can change the plan first and take the
 * money after, or fail to, and its messages come in any order and more than once. So this
 * never goes by a message: it reads the subscription's invoices as they are now.
 */
import type Stripe from 'stripe'
import type { MeteredPlan } from '@/lib/plan-settings'
import { priceIdOf } from '@/lib/stripe-plans'
import { isoDay } from '@/lib/usage-math'

type Asks = Pick<Stripe, 'invoices' | 'prices'>

/** The line that charges for a price. What is given back for the old plan is a line below zero. */
const chargeFor = (invoice: Stripe.Invoice, priceId: string | null) =>
  invoice.lines.data.find((line) => priceId !== null && line.amount > 0 && line.pricing?.price_details?.price === priceId)

/** The invoices for the plan itself, newest first. A voided one was replaced or called off. */
async function planInvoices(stripe: Asks, subscriptionId: string): Promise<Stripe.Invoice[]> {
  const { data } = await stripe.invoices.list({ subscription: subscriptionId, limit: 20 })
  return data.filter((invoice) => invoice.status !== 'void' && invoice.billing_reason?.startsWith('subscription'))
}

/**
 * The UTC day from which `priceId` is paid for, or null while it isn't. `from` is the plan
 * the account has now: everything charged since that one has to be paid, so going up in two
 * steps and paying only the second gives nothing.
 */
export async function paidSince(stripe: Asks, subscriptionId: string, priceId: string, from: MeteredPlan): Promise<string | null> {
  const [invoices, fromPrice] = await Promise.all([planInvoices(stripe, subscriptionId), priceIdOf(stripe, from)])
  let since: string | null = null
  let renewed = false
  for (const invoice of invoices) {
    const line = chargeFor(invoice, priceId)
    if (!line && chargeFor(invoice, fromPrice)) break
    if (invoice.status !== 'paid') {
      // A year that is paid stands on its own, whatever is still owed for the one before.
      if (renewed) break
      return null
    }
    if (line) since = isoDay(new Date(line.period.start * 1000))
    if (invoice.billing_reason === 'subscription_cycle') renewed = true
    else if (invoice.billing_reason !== 'subscription_update') break
  }
  return since
}

/** The bill for moving to `priceId` that is still open, if the last change was that one. */
export async function openBill(stripe: Asks, subscriptionId: string, priceId: string): Promise<{ url: string; /** The card was tried and it failed. */ failed: boolean } | null> {
  const last = (await planInvoices(stripe, subscriptionId))[0]
  if (last?.status !== 'open' || last.billing_reason !== 'subscription_update' || !last.hosted_invoice_url || !chargeFor(last, priceId)) return null
  return { url: last.hosted_invoice_url, failed: last.attempted }
}
