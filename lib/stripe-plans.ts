/** How the plans in lib/plan-settings.ts and the prices in Stripe belong together. */
import type Stripe from 'stripe'
import { TOPUP_USD, YEARLY_PLANS, priceOf, type BillingPeriod, type MeteredPlan } from '@/lib/plan-settings'

/** A price is found by its lookup key, so test and live mode need no settings of their own. */
export const PRICE_KEYS: Partial<Record<MeteredPlan, string>> = {
  starter: 'starter_yearly_usd',
  business: 'business_yearly_usd',
  business_max: 'business_max_yearly_usd',
}
/** The same plans, paid by the month. */
export const MONTHLY_PRICE_KEYS: Partial<Record<MeteredPlan, string>> = {
  starter: 'starter_monthly_usd',
  pro_annual: 'pro_monthly_usd',
  business: 'business_monthly_usd',
  business_max: 'business_max_monthly_usd',
}
export const TOPUP_PRICE_KEY = 'views_topup_usd'

const keyOf = (plan: MeteredPlan, period: BillingPeriod): string | undefined => (period === 'month' ? MONTHLY_PRICE_KEYS : PRICE_KEYS)[plan]

/** The yearly Pro price is older than the others and has no lookup key. */
const proPriceId = () => process.env.STRIPE_PRICE_ANNUAL

type Prices = Pick<Stripe, 'prices'>

async function byKey(stripe: Prices, key: string): Promise<Stripe.Price> {
  const { data } = await stripe.prices.list({ lookup_keys: [key], active: true, limit: 1 })
  if (!data[0]) throw new Error(`No active Stripe price with lookup key ${key}`)
  return data[0]
}

/** The price a plan is sold at now, or null when there is none. For recognising it, not for selling. */
export async function priceIdOf(stripe: Prices, plan: MeteredPlan, period: BillingPeriod = 'year'): Promise<string | null> {
  const key = keyOf(plan, period)
  if (!key) return (plan === 'pro_annual' && proPriceId()) || null
  return (await stripe.prices.list({ lookup_keys: [key], active: true, limit: 1 })).data[0]?.id ?? null
}

function mustCost(price: Stripe.Price, usd: number, name: string): Stripe.Price {
  if (!price.active || price.currency !== 'usd' || price.unit_amount !== usd * 100) {
    throw new Error(`The Stripe price for ${name} is ${price.unit_amount} ${price.currency}, the site says ${usd * 100} usd. Not selling.`)
  }
  return price
}

/** The price of a plan. Throws when Stripe would charge something else, or at other times, than the site shows. */
export async function planPrice(stripe: Prices, plan: MeteredPlan, period: BillingPeriod = 'year'): Promise<Stripe.Price> {
  const key = keyOf(plan, period)
  const proId = proPriceId()
  if (!key && !(plan === 'pro_annual' && proId)) throw new Error(`No Stripe price set for ${plan}`)
  const price = mustCost(key ? await byKey(stripe, key) : await stripe.prices.retrieve(proId!), priceOf(plan, period), plan)
  if (price.recurring?.interval !== period || price.recurring.interval_count !== 1) throw new Error(`The Stripe price for ${plan} is not billed once a ${period}. Not selling.`)
  return price
}

export async function topupPrice(stripe: Prices): Promise<Stripe.Price> {
  const price = mustCost(await byKey(stripe, TOPUP_PRICE_KEY), TOPUP_USD, 'a top-up')
  if (price.recurring) throw new Error('The Stripe price for a top-up is not a one-time price. Not selling.')
  return price
}

type KnownPrice = Pick<Stripe.Price, 'id' | 'lookup_key' | 'metadata'> & { recurring?: Pick<Stripe.Price.Recurring, 'interval' | 'interval_count'> | null }
export interface Offer { plan: MeteredPlan; period: BillingPeriod }

/**
 * The plan a subscription is for and how it is billed, or null when its price isn't one we
 * know. The period is the interval Stripe has on the price, never worked out from the amount.
 */
export function offerOfPrice(price: KnownPrice | null | undefined): Offer | null {
  if (!price) return null
  const { interval = 'year', interval_count = 1 } = price.recurring ?? {}
  if ((interval !== 'month' && interval !== 'year') || interval_count !== 1) return null
  const named = price.metadata?.plan
  const plan = price.id === proPriceId() ? 'pro_annual'
    : YEARLY_PLANS.find((p) => p === named || Boolean(price.lookup_key && [PRICE_KEYS[p], MONTHLY_PRICE_KEYS[p]].includes(price.lookup_key)))
  return plan ? { plan, period: interval } : null
}

/** Highest total to accept for a plan: its price and about 30% tax. */
export const maxPlanCents = (plan: MeteredPlan, period: BillingPeriod = 'year'): number => Math.ceil(priceOf(plan, period) * 130)

// ── What a plan falls back to when it ends ──────────────────────────

export type FallbackTier = 'free' | 'pro_lifetime'

/** Written on the subscription when it is bought: people who own Pro for life go back to it, everyone else to Free. */
export const fallbackFor = (tierBefore: string | null | undefined): FallbackTier =>
  tierBefore === 'pro_lifetime' || tierBefore === 'pro' ? 'pro_lifetime' : 'free'

/**
 * Where an ended subscription leaves the account. Subscriptions from before the new
 * pricing carry no note; those customers were promised they keep Pro. Starter is never
 * a way to get there.
 */
export function tierAfterCancel(metadata: Stripe.Metadata | null | undefined, plan: string | null | undefined): FallbackTier {
  const noted = metadata?.cancelTo
  if (noted === 'free' || noted === 'pro_lifetime') return noted
  return plan === 'starter' ? 'free' : 'pro_lifetime'
}

/** Only the plan, for the webhook until it knows about months. */
export const planOfPrice = (price: KnownPrice | null | undefined): MeteredPlan | null => offerOfPrice(price)?.plan ?? null
