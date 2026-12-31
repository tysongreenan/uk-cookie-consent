/**
 * Has a move to a bigger plan been paid for? Stripe can change the plan first and take the
 * money after, or fail to, and its messages come in any order and more than once. So this
 * never goes by a message: it reads the subscription's invoices as they are now.
 */
import type Stripe from 'stripe'
import { isoDay } from '@/lib/usage-math'

type Asks = Pick<Stripe, 'invoices'>

/** A line that charges, also when a discount makes it zero. What is given back for the old plan is the other kind. */
const charges = (line: Stripe.InvoiceLineItem) => line.amount >= 0 && !line.parent?.subscription_item_details?.proration_details?.credited_items
const chargeFor = (invoice: Stripe.Invoice, priceId: string) =>
  invoice.lines.data.find((line) => charges(line) && line.pricing?.price_details?.price === priceId)

/** What was billed for the plan, newest first. A voided bill was replaced or called off. */
async function planInvoices(stripe: Asks, subscriptionId: string): Promise<Stripe.Invoice[]> {
  const invoices: Stripe.Invoice[] = []
  for (let after: string | undefined; ; after = invoices[invoices.length - 1].id) {
    const { data, has_more } = await stripe.invoices.list({ subscription: subscriptionId, limit: 100, ...(after && { starting_after: after }) })
    invoices.push(...data)
    if (!has_more || !data.length) break
  }
  return invoices.filter((invoice) => invoice.status !== 'void' && invoice.billing_reason?.startsWith('subscription'))
}

/** What is still owed, newest first: any plan change, and any year since the last one that was paid. A year written off before that is over. */
function owedOf(invoices: Stripe.Invoice[]): Stripe.Invoice[] {
  const change = (invoice: Stripe.Invoice) => invoice.billing_reason === 'subscription_update'
  const paidYear = invoices.findIndex((invoice) => invoice.status === 'paid' && !change(invoice))
  return invoices.filter((invoice, i) => invoice.status !== 'paid' && (change(invoice) || paidYear < 0 || i < paidYear))
}

/**
 * The UTC day from which `priceId` is paid for, or null while it isn't. `year`: it was paid
 * as a whole year, and not as the difference between two plans. The newest charge
 * has to be for this price and paid, and nothing may be owed from before: going up,
 * not paying and going back can leave credit at Stripe, which must not pay for the next
 * move or a renewal in between.
 */
export async function paidSince(stripe: Asks, subscriptionId: string, priceId: string): Promise<{ day: string; year: boolean } | null> {
  const invoices = await planInvoices(stripe, subscriptionId)
  if (owedOf(invoices).length) return null
  const newest = invoices.find((invoice) => invoice.lines.data.some(charges))
  const line = newest?.status === 'paid' ? chargeFor(newest, priceId) : undefined
  return line ? { day: isoDay(new Date(line.period.start * 1000)), year: newest?.billing_reason !== 'subscription_update' } : null
}

export interface OpenBill {
  /** Stripe's page to pay it on. */
  url: string
  /** The card was tried and it failed. */
  failed: boolean
  /** It is for the plan that was asked about, and not an earlier one. */
  same: boolean
}

/** The newest bill of a plan that still has to be paid, or null. */
export const owedBill = async (stripe: Asks, subscriptionId: string): Promise<Stripe.Invoice | null> =>
  owedOf(await planInvoices(stripe, subscriptionId)).find((invoice) => invoice.status !== 'draft') ?? null

/** The newest bill for the plan that still has to be paid, or null. */
export async function openBill(stripe: Asks, subscriptionId: string, priceId: string): Promise<OpenBill | null> {
  const invoices = await planInvoices(stripe, subscriptionId)
  const owed = owedOf(invoices).find((invoice) => invoice.status !== 'draft')
  if (!owed?.hosted_invoice_url) return null
  return { url: owed.hosted_invoice_url, failed: owed.attempted, same: owed === invoices[0] && Boolean(chargeFor(owed, priceId)) }
}
