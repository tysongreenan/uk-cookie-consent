/** Opens the Stripe page for one purchase of the new pricing: a plan by the year or the month, a bigger plan, or a view top-up. */
import type { SupabaseClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'
import { buyPath, pricingBackPath } from '@/lib/buy-flow'
import { BILLING_CYCLE, LOYALTY_YEARLY_USD, PLAN_SETTINGS, YEARLY_PLANS, billedBy, isMeteredPlan, planLabelFor, type BillingPeriod, type MeteredPlan } from '@/lib/plan-settings'
import { usageViewer } from '@/lib/plan-usage'
import { MAX_TOPUPS, limitFor, ownsLifetimePro } from '@/lib/usage-math'
import { openBill } from '@/lib/plan-payment'
import { fallbackFor, planPrice, topupPrice, type Offer } from '@/lib/stripe-plans'
import { BILLING_PATH, doneUrl, freeToChange, mustAllow, openStep } from '@/lib/stripe-portal'
import { TOPUP_KIND } from '@/lib/topups'

/** Without a period, a plan is bought by the year. `from`: the page to go back to, the pop-up on the pricing page or the billing page. */
export type Purchase = { plan: MeteredPlan; period?: BillingPeriod; from?: 'pricing' | 'billing' } | { topups: number; from?: 'billing' }
type Answer = { url: string } | { error: string; status: number }

const BY_HAND = 'Your plan was set up by hand. Email support@cookie-banner.ca and a person will change it for you.'
const refuse = (error: string, status = 400): Answer => ({ error, status })

/** What was asked for, or null. `billingCycle: 'annual'` is a page that was open since before the new pricing. */
export function readPurchase(body: unknown): Purchase | null {
  const { plan, topups, billingCycle, period = 'year', from } = (body ?? {}) as Record<string, unknown>
  if (YEARLY_PLANS.includes(plan as MeteredPlan)) {
    const back = from === 'pricing' || from === 'billing' ? { from } as const : {}
    // 'annual' is what the pages before this one said. A word we don't know is no reason to pick a price for them.
    if (period === 'year' || period === 'annual') return { plan: plan as MeteredPlan, period: 'year', ...back }
    return period === 'month' ? { plan: plan as MeteredPlan, period, ...back } : null
  }
  if (plan === undefined && Number.isInteger(topups) && (topups as number) >= 1 && (topups as number) <= MAX_TOPUPS) return { topups: topups as number, ...(from === 'billing' ? { from } : {}) }
  return plan === undefined && topups === undefined && billingCycle === 'annual' ? { plan: 'pro_annual', period: 'year' } : null
}

export async function openCheckout({ supabase, stripe, userId, email, purchase, baseUrl }: {
  supabase: Pick<SupabaseClient, 'from'>
  stripe: Stripe
  userId: string
  email: string | null | undefined
  purchase: Purchase
  baseUrl: string
}): Promise<Answer> {
  const viewer = await usageViewer(supabase, userId)
  if (viewer.access !== 'owner') {
    return refuse(`This workspace runs on ${viewer.ownerName || 'its owner'}'s plan, so only they can buy for it. Switch to your own workspace to buy for yourself.`, 403)
  }
  const { data: user, error } = await supabase
    .from('User').select('planTier, billingCycle, stripeCustomerId, stripeSubscriptionId, createdAt, upgradedAt, stripePaymentIntentId, loyaltyUpgradeEligible').eq('id', userId).single()
  if (error || !user) throw new Error(error?.message || 'account not found')
  const current: string = user.planTier || 'free'

  const common = {
    billing_address_collection: 'required',
    payment_method_types: ['card'],
    // The price on our page is in US dollars. Without this, Stripe can show buyers elsewhere their own currency, with a fee on top.
    adaptive_pricing: { enabled: false },
    success_url: `${baseUrl}/upgrade/success?session_id={CHECKOUT_SESSION_ID}`,
  } satisfies Stripe.Checkout.SessionCreateParams
  const customer = user.stripeCustomerId ? { customer: user.stripeCustomerId as string } : { customer_email: email || undefined }

  if ('topups' in purchase) {
    if (!isMeteredPlan(current)) return refuse('Your plan has no view limit, so there is nothing to add.')
    const { data: extra, error: extraError } = await supabase.from('view_accounts').select('limits_apply_from').eq('account_id', userId).maybeSingle()
    if (extraError) throw new Error(extraError.message)
    if (!limitFor({ ...user, planTier: current, limitsApplyFrom: extra?.limits_apply_from }).applies) return refuse('Your plan has no view limit right now, so there is nothing to add.')
    const price = await topupPrice(stripe)
    const metadata = { kind: TOPUP_KIND, userId, plan: current, views: String(PLAN_SETTINGS[current].topupViews * purchase.topups) }
    const session = await stripe.checkout.sessions.create({
      ...common, ...customer,
      ...(user.stripeCustomerId ? {} : { customer_creation: 'always' as const }),
      mode: 'payment',
      line_items: [{ price: price.id, quantity: purchase.topups }],
      cancel_url: `${baseUrl}${purchase.from === 'billing' ? BILLING_PATH : '/dashboard/usage'}`,
      metadata,
      // Also on the payment, so a refund can tell a top-up from a plan.
      payment_intent_data: { metadata, receipt_email: email || undefined },
      invoice_creation: { enabled: true },
    })
    return { url: session.url! }
  }

  const { plan, period = 'year', from } = purchase
  const goBack = `${baseUrl}${from === 'billing' ? BILLING_PATH : from === 'pricing' ? pricingBackPath({ plan, period }) : buyPath(plan, period, 'back')}`
  const ownsPro = fallbackFor(current) === 'pro_lifetime'
  if (current !== 'free' && !ownsPro) {
    if (!isMeteredPlan(current) || !user.stripeSubscriptionId || !user.stripeCustomerId) return refuse(BY_HAND)
    return changePlan({ stripe, ownsLifetime: ownsLifetimePro({ ...user, planTier: current }), from, has: { plan: current, period: billedBy(user) }, wants: { plan, period }, subscriptionId: user.stripeSubscriptionId, customer: user.stripeCustomerId, baseUrl, goBack })
  }
  if (user.stripeSubscriptionId) {
    // Refunded, but the yearly plan was left running: buying now would bill them for two.
    // Only "no such subscription" means there is none; when Stripe can't be asked, nothing is sold.
    const old = await stripe.subscriptions.retrieve(user.stripeSubscriptionId).catch((error) => {
      if (error?.code === 'resource_missing') return null
      throw error
    })
    if (old && !['canceled', 'incomplete_expired'].includes(old.status)) return refuse(BY_HAND)
  }
  if (ownsPro && plan === 'starter') return refuse('You already own Pro, which includes everything in Starter.')
  if (ownsPro && plan === 'pro_annual' && period === 'month') return refuse(`You already own Pro. Your price for the features we add, $${LOYALTY_YEARLY_USD}, is a yearly one.`)

  const price = await planPrice(stripe, plan, period)
  const coupon = ownsPro && plan === 'pro_annual' ? await loyaltyCoupon(stripe) : null
  const metadata = { userId, userEmail: email || '', planTier: plan, billingCycle: BILLING_CYCLE[period], cancelTo: fallbackFor(current) }
  const session = await stripe.checkout.sessions.create({
    ...common, ...customer,
    mode: 'subscription',
    line_items: [{ price: price.id, quantity: 1 }],
    cancel_url: goBack,
    // Stripe takes a discount or a promo code field, not both.
    ...(coupon ? { discounts: [{ coupon }] } : { allow_promotion_codes: true }),
    metadata,
    subscription_data: {
      metadata,
      // Moving to yearly later then starts a new year that day and bills it at once. Stripe's
      // newer way keeps the old billing date and doesn't say what it does with the year.
      ...(period === 'month' ? { billing_mode: { type: 'classic' as const } } : {}),
    },
  })
  return { url: session.url! }
}

/** The page promises lifetime customers a price, so without a coupon that gives it there is no sale. */
async function loyaltyCoupon(stripe: Stripe): Promise<string> {
  const id = process.env.STRIPE_COUPON_LOYALTY
  if (!id) throw new Error('STRIPE_COUPON_LOYALTY is not set. Not selling.')
  const full = PLAN_SETTINGS.pro_annual.yearlyUsd * 100
  const { amount_off, percent_off, valid, currency, duration } = await stripe.coupons.retrieve(id)
  const pays = Math.round(full - (amount_off ?? (full * (percent_off ?? 0)) / 100))
  if (!valid || pays !== LOYALTY_YEARLY_USD * 100) throw new Error(`The loyalty coupon makes yearly Pro ${pays} cents, the site says ${LOYALTY_YEARLY_USD * 100}. Not selling.`)
  // "$49 a year" is every year, so a coupon for the first year only is not enough.
  if (duration !== 'forever' || (amount_off && currency !== 'usd')) throw new Error(`The loyalty coupon is ${duration}, ${currency ?? 'any currency'}. It has to be forever, in usd. Not selling.`)
  return id
}

/**
 * Another plan, or paying another way, while subscribed. Stripe's own page shows what it costs
 * and when it starts, and the webhook changes the plan. Moving up, or going to a year, is paid
 * today, less what they already paid for. A smaller plan, or paying by the month, waits for
 * the end of what was paid for.
 */
async function changePlan({ stripe, ownsLifetime, from, has, wants: { plan, period }, subscriptionId, customer, baseUrl, goBack }: {
  stripe: Stripe; ownsLifetime: boolean; from?: 'pricing' | 'billing'; has: Offer; wants: Offer; subscriptionId: string; customer: string; baseUrl: string; goBack: string
}): Promise<Answer> {
  if (plan === has.plan && period === has.period) return refuse(`You are already on ${planLabelFor(plan)}.`)
  const smaller = YEARLY_PLANS.indexOf(plan) < YEARLY_PLANS.indexOf(has.plan)
  const monthly = has.period === 'year' && period === 'month'
  if (smaller && ownsLifetime) return refuse('You already own Pro for life. To stop paying for more, cancel in Billing.')
  if (monthly && ownsLifetime && plan === 'pro_annual') return refuse('Your price is a yearly one.')
  // One change at a time: Stripe can only wait for the end of the period with a plain step down.
  if ((smaller && period !== has.period) || (monthly && plan !== has.plan)) return refuse('Change the plan first, and how you pay after that.')
  const subscription = await stripe.subscriptions.retrieve(subscriptionId)
  const price = await planPrice(stripe, plan, period)
  // They picked this one before and it isn't paid yet: that bill, not a second one.
  const bill = await openBill(stripe, subscriptionId, price.id)
  if (bill?.same) return { url: bill.url }
  if (bill) return refuse('An earlier bill is not paid yet. Pay it in Billing and try again.')
  if (subscription.cancel_at_period_end || subscription.cancel_at) return refuse('Your plan is set to end. Press "Keep my plan" in Billing and try again.')
  if (subscription.status !== 'active') return refuse('Your last payment did not go through. Update your card in Billing and try again.')
  // The $50 off for lifetime customers is for a year of Pro. On a month of it, Pro would be free.
  if (monthly && subscription.discounts?.length) return refuse('Your yearly price has a discount that paying by the month would end. Email support@cookie-banner.ca and a person will change it for you.')
  if (!(await freeToChange(stripe, subscription))) return refuse('Another change to your plan is already waiting. Call that off in Billing and try again.')
  const later = smaller || monthly
  const portal = await mustAllow(stripe, smaller ? 'smaller' : monthly ? 'monthly' : 'up')
  return {
    url: await openStep(stripe, {
      portal,
      customer,
      flow: {
        type: 'subscription_update_confirm',
        subscription_update_confirm: { subscription: subscriptionId, items: [{ id: subscription.items.data[0].id, price: price.id, quantity: 1 }] },
      },
      backTo: later && from !== 'billing' ? `${baseUrl}/upgrade` : goBack,
      done: later || from === 'billing' ? doneUrl(baseUrl, 'change') : `${baseUrl}/upgrade/success?plan=${plan}${period === 'month' ? '&period=month' : ''}`,
    }),
  }
}
