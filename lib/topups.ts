/** Paid view top-ups: crediting one exactly once, and taking one back after a refund. */
import type { SupabaseClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'
import { viewMonth } from '@/lib/free-views'
import { refreshBanners, settleAccount } from '@/lib/plan-usage'

/** `kind` in the metadata of a top-up's checkout and payment. */
export const TOPUP_KIND = 'topup'

type Db = Pick<SupabaseClient, 'from' | 'rpc'>

const idOf = (value: string | { id: string } | null | undefined): string | null =>
  typeof value === 'string' ? value : value?.id ?? null

/**
 * Adds the views of a paid checkout. Throws when anything goes wrong, so that Stripe
 * sends the event again: someone who paid must get their views. A repeat adds nothing.
 */
export async function creditTopup(supabase: Db, session: Stripe.Checkout.Session, now: Date = new Date()): Promise<boolean> {
  const accountId = session.metadata?.userId
  const views = Number(session.metadata?.views)
  if (!accountId || !Number.isInteger(views) || views <= 0) throw new Error(`Top-up ${session.id} has no account or views`)
  // First note what was already used, so views from before the payment don't eat the new ones.
  const period = await settleAccount(supabase, accountId, now)
  const { data: added, error } = await supabase.rpc('credit_view_topup', {
    p_account_id: accountId,
    // Without views to count (lifetime) there is no period to put right, only a balance.
    p_kind: period?.kind ?? 'month',
    p_starts_on: period?.starts_on ?? viewMonth(now),
    p_session_id: session.id,
    p_payment_intent_id: idOf(session.payment_intent),
    p_views: views,
    p_amount_cents: session.amount_total ?? 0,
    p_currency: session.currency || 'usd',
  })
  if (error) throw new Error(error.message)
  const customer = idOf(session.customer)
  if (customer) {
    // Only fills a gap, so their receipts can be found. A plan's own customer stays.
    const { error: customerError } = await supabase.from('User').update({ stripeCustomerId: customer }).eq('id', accountId).is('stripeCustomerId', null)
    if (customerError) throw new Error(customerError.message)
  }
  await refreshBanners(supabase, accountId)
  return Boolean(added)
}

/** Takes the refunded share of a top-up back. The plan is not touched. Throws when the top-up isn't there (yet). */
export async function takeBackTopup(supabase: Db, paymentIntentId: string, refundedCents: number, chargedCents: number): Promise<string> {
  const { data: accountId, error } = await supabase.rpc('take_back_view_topup', {
    p_payment_intent_id: paymentIntentId, p_refunded_cents: refundedCents, p_charged_cents: chargedCents,
  })
  if (error) throw new Error(error.message)
  if (!accountId) throw new Error(`Top-up with payment ${paymentIntentId} not found`)
  return accountId as string
}
