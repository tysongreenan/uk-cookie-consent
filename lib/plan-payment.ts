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

const unpaidChange = (invoice: Stripe.Invoice) => invoice.billing_reason === 'subscription_update' && invoice.status !== 'paid'

/**
 * The UTC day from which `priceId` is paid for, or null while it isn't. The newest charge
 * has to be for this price and paid, and no earlier change may still be unpaid: going up,
 * not paying and going back can leave credit at Stripe, which must not pay for the next
 * move or a renewal in between.
 */
export async function paidSince(stripe: Asks, subscriptionId: string, priceId: string): Promise<string | null> {
  const invoices = await planInvoices(stripe, subscriptionId)
  if (invoices.some(unpaidChange)) return null
  const newest = invoices.find((invoice) => invoice.lines.data.some((line) => line.amount > 0))
  const line = newest?.status === 'paid' ? chargeFor(newest, priceId) : undefined
  return line ? isoDay(new Date(line.period.start * 1000)) : null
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
  const invoices = await planInvoices(stripe, subscriptionId)
  const owed = invoices.find((invoice) => unpaidChange(invoice) && invoice.status !== 'draft')
  if (!owed?.hosted_invoice_url) return null
  return { url: owed.hosted_invoice_url, failed: owed.attempted, same: owed === invoices[0] && Boolean(chargeFor(owed, priceId)) }
}
