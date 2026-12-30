/**
 * Has a move to a bigger plan been paid for? Stripe can change the plan first and take the
 * money after, or fail to, and its messages come in any order and more than once. So this
 * never goes by a message: it reads the subscription's invoices as they are now.
 */
import type Stripe from 'stripe'
import { isoDay } from '@/lib/usage-math'

type Asks = Pick<Stripe, 'invoices'>

/** The line that charges for a price. What is given back for the old plan is a line below zero. */
const chargeFor = (invoice: Stripe.Invoice, priceId: string) =>
  invoice.lines.data.find((line) => line.amount > 0 && line.pricing?.price_details?.price === priceId)

/** What was billed for the plan since the last year that is paid, that one included, newest first. Null when that isn't clear. */
async function sincePaidYear(stripe: Asks, subscriptionId: string): Promise<Stripe.Invoice[] | null> {
  const { data } = await stripe.invoices.list({ subscription: subscriptionId, limit: 100 })
  // A voided one was replaced or called off.
  const invoices = data.filter((invoice) => invoice.status !== 'void' && invoice.billing_reason?.startsWith('subscription'))
  const year = invoices.findIndex((invoice) => invoice.status === 'paid' && invoice.billing_reason !== 'subscription_update')
  return year < 0 ? null : invoices.slice(0, year + 1)
}

/**
 * The UTC day from which `priceId` is paid for, or null while it isn't. Every bill since
 * the last paid year has to be paid, not just the newest: going up, not paying and going
 * back can leave credit at Stripe, and that must not pay for the next move.
 */
export async function paidSince(stripe: Asks, subscriptionId: string, priceId: string): Promise<string | null> {
  const invoices = await sincePaidYear(stripe, subscriptionId)
  if (!invoices?.every((invoice) => invoice.status === 'paid')) return null
  for (const invoice of invoices) {
    const line = chargeFor(invoice, priceId)
    if (line) return isoDay(new Date(line.period.start * 1000))
  }
  return null
}

export interface OpenBill {
  /** Stripe's page to pay it on. */
  url: string
  /** The card was tried and it failed. */
  failed: boolean
  /** It is for the plan that was asked about, and not for an earlier change. */
  same: boolean
}

/** The newest bill for changing plan that still has to be paid, or null. */
export async function openBill(stripe: Asks, subscriptionId: string, priceId: string): Promise<OpenBill | null> {
  const invoices = (await sincePaidYear(stripe, subscriptionId)) ?? []
  const owed = invoices.find((invoice) => invoice.billing_reason === 'subscription_update' && (invoice.status === 'open' || invoice.status === 'uncollectible'))
  if (!owed?.hosted_invoice_url) return null
  return { url: owed.hosted_invoice_url, failed: owed.attempted, same: owed === invoices[0] && Boolean(chargeFor(owed, priceId)) }
}
