import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Stripe from 'stripe'
import { PLAN_SETTINGS, TOPUP_USD } from '@/lib/plan-settings'
import { fakeSupabase } from '@/lib/test-support/fake-supabase'
import { planFunctions } from '../../../../scripts/pricing-demo-functions.mjs'

const world = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, rpcs: {} as Record<string, any>, subscription: null as any, payment: null as any, invoice: null as any, bills: [] as any[] }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => fakeSupabase(world.tables, world.rpcs) }))
vi.mock('@/lib/audit-log', () => ({ logActivity: vi.fn(), AuditAction: {} }))
const told = vi.hoisted(() => [] as string[])
vi.mock('@/lib/admin-email', () => ({ notifyAdmins: async (subject: string) => told.push(subject) > 0 }))
vi.mock('@/lib/dispute-evidence', () => ({ generateDisputeEvidence: vi.fn() }))
const purged = vi.hoisted(() => [] as string[])
vi.mock('@/lib/banner-cache', () => ({ invalidateBannerCache: async (id: string) => void purged.push(id) }))
const real = new Stripe('sk_test_x')
vi.mock('@/lib/stripe-client', () => ({
  getStripe: () => ({
    webhooks: real.webhooks,
    subscriptions: { retrieve: async () => world.subscription },
    paymentIntents: { retrieve: async () => { if (!world.payment) throw new Error('Stripe is down'); return world.payment } },
    invoices: { list: async () => ({ data: world.bills }) },
    invoicePayments: { list: async () => ({ data: world.invoice ? [{ invoice: world.invoice }] : [] }) },
  }),
}))
import { POST } from './route'

const SECRET = 'whsec_test'
const price = (plan: string) => ({ id: `price_${plan}`, lookup_key: null, metadata: { plan } })
const subscription = (plan: string, extra = {}) => ({ id: 'sub_1', status: 'active', billing_cycle_anchor: Date.UTC(2027, 1, 20) / 1000, metadata: { cancelTo: 'free' }, items: { data: [{ price: price(plan) }] }, ...extra })

async function send(type: string, object: object) {
  const payload = JSON.stringify({ id: 'evt_1', object: 'event', created: Math.floor(Date.now() / 1000), type, data: { object } })
  const signature = real.webhooks.generateTestHeaderString({ payload, secret: SECRET })
  return (await POST(new Request('http://x', { method: 'POST', body: payload, headers: { 'stripe-signature': signature } }) as any)).status
}
const user = () => world.tables.User[0]
function setUser(fields: object) {
  world.tables = {
    User: [{ id: 'u1', email: 'u1@example.com', planTier: 'free', currentTeamId: null, stripeCustomerId: null, stripeSubscriptionId: null, createdAt: '2027-02-20', upgradedAt: null, ...fields }],
    SimpleBanners: [{ id: 'b1', userId: 'u1' }],
  }
}
let credited: Set<string>
let calls: string[]
beforeEach(() => {
  vi.stubEnv('STRIPE_WEBHOOK_SECRET', SECRET)
  vi.stubEnv('NEW_PRICING_FROM', '2026-01-01')
  vi.stubEnv('STRIPE_PRICE_ANNUAL', 'price_old_pro')
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  purged.length = 0
  credited = new Set()
  calls = []
  world.payment = { metadata: {}, customer: 'cus_1' }
  world.invoice = null
  world.bills = []
  world.subscription = subscription('pro_annual')
  told.length = 0
  const sums = planFunctions(() => world.tables)
  world.rpcs = {
    ...sums,
    settle_view_usage: (a: any) => (calls.push('settle'), sums.settle_view_usage(a)),
    credit_view_topup: (a: any) => {
      if (credited.has(a.p_session_id)) return false
      credited.add(a.p_session_id)
      calls.push(`credit ${a.p_views}`)
      return true
    },
    take_back_view_topup: (a: any) => (calls.push(`back ${a.p_refunded_cents}/${a.p_charged_cents}`), a.p_payment_intent_id === 'pi_topup' ? 'u1' : null),
  }
  setUser({})
})
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })

const bought = (plan: string, cents = PLAN_SETTINGS[plan as 'starter'].yearlyUsd * 100) => ({
  id: 'cs_1', mode: 'subscription', payment_status: 'paid', subscription: 'sub_1', customer: 'cus_1', amount_total: cents, currency: 'usd',
  metadata: { userId: 'u1', planTier: plan, billingCycle: 'annual' },
})
const topup = { id: 'cs_t', mode: 'payment', payment_status: 'paid', customer: 'cus_1', payment_intent: 'pi_topup', amount_total: TOPUP_USD * 100, currency: 'usd', metadata: { kind: 'topup', userId: 'u1', views: '10000' } }

// ── Buying a plan ───────────────────────────────────────────────────

it.each(['starter', 'pro_annual', 'business', 'business_max'])('gives the plan that was paid for: %s', async (plan) => {
  world.subscription = subscription(plan)
  expect(await send('checkout.session.completed', bought(plan))).toBe(200)
  expect(user()).toMatchObject({ planTier: plan, stripeSubscriptionId: 'sub_1', subscriptionStatus: 'active' })
  expect(world.tables.Payment).toMatchObject([{ planTier: plan }])
  expect(purged).toEqual(['b1'])
})

it('takes tax on top of the biggest plan, and refuses an amount far above the price', async () => {
  expect(await send('checkout.session.completed', bought('business_max', PLAN_SETTINGS.business_max.yearlyUsd * 115))).toBe(200)
  setUser({})
  expect(await send('checkout.session.completed', bought('starter', PLAN_SETTINGS.pro_annual.yearlyUsd * 100))).toBe(400)
  expect(user().planTier).toBe('free')
})

// ── Changing and ending a plan ──────────────────────────────────────

it('follows a change of plan, using what Stripe says now', async () => {
  setUser({ planTier: 'starter', stripeSubscriptionId: 'sub_1' })
  world.subscription = subscription('business')
  const bill = (plan: string, billing_reason: string) => ({ status: 'paid', billing_reason, lines: { data: [{ amount: 100, period: { start: Date.UTC(2027, 2, 1) / 1000 }, pricing: { price_details: { price: `price_${plan}` } } }] } })
  world.bills = [bill('business', 'subscription_update'), bill('starter', 'subscription_create')]
  await send('customer.subscription.updated', subscription('pro_annual'))
  expect(user().planTier).toBe('business')
})

it('leaves the plan alone when the payment is late, the price is unknown or the account was refunded', async () => {
  world.subscription = subscription('business')
  setUser({ planTier: 'starter', stripeSubscriptionId: 'sub_1' })
  await send('customer.subscription.updated', subscription('business', { status: 'past_due' }))
  expect(user()).toMatchObject({ planTier: 'starter', subscriptionStatus: 'past_due' })
  // Where Stripe can leave it after the last try. The Terms say the plan then stays until we end it.
  await send('customer.subscription.updated', subscription('business', { status: 'unpaid' }))
  expect(user()).toMatchObject({ planTier: 'starter', subscriptionStatus: 'past_due' })
  await send('customer.subscription.updated', subscription('nothing we sell'))
  expect(user().planTier).toBe('starter')
  setUser({ planTier: 'free', stripeSubscriptionId: 'sub_1' })
  await send('customer.subscription.updated', subscription('business'))
  expect(user().planTier).toBe('free')
})

it.each([
  ['starter', { cancelTo: 'free' }, 'free'],
  ['pro_annual', { cancelTo: 'free' }, 'free'],
  ['pro_annual', { cancelTo: 'pro_lifetime' }, 'pro_lifetime'],
  // Bought before the new pricing: no note, and they were promised they keep Pro.
  ['pro_annual', {}, 'pro_lifetime'],
  ['starter', {}, 'free'],
])('a cancelled %s with %o becomes %s', async (plan, metadata, after) => {
  setUser({ planTier: plan, stripeSubscriptionId: 'sub_1' })
  await send('customer.subscription.deleted', subscription(plan, { metadata }))
  expect(user()).toMatchObject({ planTier: after, subscriptionStatus: 'canceled' })
})

it('a renewal moves the end date, paying the difference for a bigger plan does not', async () => {
  setUser({ planTier: 'business', stripeSubscriptionId: 'sub_1', subscriptionEndsAt: 'old' })
  world.subscription = subscription('business')
  const invoice = { id: 'in_1', amount_paid: 5000, currency: 'usd', customer: 'cus_1', parent: { subscription_details: { subscription: 'sub_1' } } }
  await send('invoice.paid', { ...invoice, billing_reason: 'subscription_update' })
  expect(user().subscriptionEndsAt).toBe('old')
  await send('invoice.paid', { ...invoice, billing_reason: 'subscription_cycle' })
  expect(user().subscriptionEndsAt).not.toBe('old')
  expect(world.tables.Payment.map((p) => [p.planTier, p.paymentType])).toEqual([['business', 'subscription_update'], ['business', 'subscription_renewal']])
})

it('writes down when a cancelled plan ends, and forgets it when it is turned back on', async () => {
  const march = Date.UTC(2028, 2, 1) / 1000
  const items = { data: [{ price: price('starter'), current_period_end: march }] }
  setUser({ planTier: 'starter', stripeSubscriptionId: 'sub_1', subscriptionStatus: 'active' })
  world.subscription = subscription('starter', { items, cancel_at_period_end: true, cancel_at: null })
  await send('customer.subscription.updated', world.subscription)
  expect(user()).toMatchObject({ planTier: 'starter', subscriptionStatus: 'ending', subscriptionEndsAt: '2028-03-01T00:00:00.000Z' })
  // Paying for a bigger plan doesn't undo it.
  await send('invoice.paid', { id: 'in_1', amount_paid: 5000, currency: 'usd', customer: 'cus_1', billing_reason: 'subscription_update', parent: { subscription_details: { subscription: 'sub_1' } } })
  expect(user().subscriptionStatus).toBe('ending')
  // Neither does any other payment, and the end date stays.
  await send('invoice.paid', { id: 'in_2', amount_paid: 500, currency: 'usd', customer: 'cus_1', billing_reason: 'manual', parent: { subscription_details: { subscription: 'sub_1' } } })
  expect(user()).toMatchObject({ subscriptionStatus: 'ending', subscriptionEndsAt: '2028-03-01T00:00:00.000Z' })
  // Turned back on, and then the old event arrives late: what Stripe says now counts.
  const old = world.subscription
  world.subscription = subscription('starter', { items, cancel_at_period_end: false, cancel_at: null })
  await send('customer.subscription.updated', world.subscription)
  await send('customer.subscription.updated', old)
  expect(user()).toMatchObject({ subscriptionStatus: 'active', subscriptionEndsAt: '2028-03-01T00:00:00.000Z' })
})

it('an old cancel message that arrives after the plan is over changes nothing', async () => {
  setUser({ planTier: 'free', stripeSubscriptionId: 'sub_1', subscriptionStatus: 'canceled', subscriptionEndsAt: null })
  world.subscription = subscription('starter', { status: 'canceled' })
  await send('customer.subscription.updated', subscription('starter', { cancel_at_period_end: false, cancel_at: Date.UTC(2027, 5, 1) / 1000 }))
  expect(user()).toMatchObject({ planTier: 'free', subscriptionStatus: 'canceled', subscriptionEndsAt: null })
})

it('uses the day Stripe names when a plan is set to end on another day', async () => {
  setUser({ planTier: 'pro_annual', stripeSubscriptionId: 'sub_1' })
  world.subscription = subscription('pro_annual', { cancel_at_period_end: false, cancel_at: Date.UTC(2027, 5, 1) / 1000 })
  await send('customer.subscription.updated', world.subscription)
  expect(user()).toMatchObject({ subscriptionStatus: 'ending', subscriptionEndsAt: '2027-06-01T00:00:00.000Z' })
})

// ── Top-ups ─────────────────────────────────────────────────────────

it('adds a top-up once, however often Stripe sends it, and keeps the plan', async () => {
  expect(await send('checkout.session.completed', topup)).toBe(200)
  expect(await send('checkout.session.completed', topup)).toBe(200)
  // What was used before the payment is noted first.
  expect(calls).toEqual(['settle', 'credit 10000', 'settle'])
  expect(user()).toMatchObject({ planTier: 'free', stripeCustomerId: 'cus_1' })
  expect(purged).toContain('b1')
})

it('asks Stripe to try again when the views could not be added', async () => {
  world.rpcs.credit_view_topup = () => { throw new Error('database down') }
  expect(await send('checkout.session.completed', topup)).toBe(500)
})

it('adds nothing for a top-up that is not paid', async () => {
  await send('checkout.session.completed', { ...topup, payment_status: 'unpaid' })
  expect(calls).toEqual([])
})

it('a refunded top-up takes views back, never the plan', async () => {
  setUser({ planTier: 'pro_annual', stripeCustomerId: 'cus_1' })
  const charge = { id: 'ch_1', customer: 'cus_1', payment_intent: 'pi_topup', amount: 500, amount_refunded: 200, refunded: false, metadata: { kind: 'topup' } }
  expect(await send('charge.refunded', charge)).toBe(200)
  expect(await send('charge.refunded', { ...charge, amount_refunded: 500, refunded: true })).toBe(200)
  expect(calls).toEqual(['back 200/500', 'back 500/500'])
  expect(user().planTier).toBe('pro_annual')
  // The refund came before the purchase was written down: Stripe has to send it again.
  expect(await send('charge.refunded', { ...charge, payment_intent: 'pi_other' })).toBe(500)
})

it('a disputed top-up takes views back, never the plan', async () => {
  setUser({ planTier: 'pro_annual', stripeCustomerId: 'cus_1' })
  world.payment = { metadata: { kind: 'topup' } }
  expect(await send('charge.dispute.created', { id: 'dp_1', payment_intent: 'pi_topup', amount: 500 })).toBe(200)
  expect(calls).toEqual(['back 1/1'])
  expect(user().planTier).toBe('pro_annual')
})

// ── Refunded plans, as before ───────────────────────────────────────

it('a refunded plan goes to Free, or back to the Pro someone already owned', async () => {
  const charge = { id: 'ch_1', customer: 'cus_1', payment_intent: 'pi_1', amount: 9900, amount_refunded: 9900, refunded: true, metadata: {} }
  setUser({ planTier: 'pro_lifetime', stripeCustomerId: 'cus_1' })
  await send('charge.refunded', charge)
  expect(user().planTier).toBe('free')
  for (const [cancelTo, after] of [['free', 'free'], ['pro_lifetime', 'pro_lifetime']]) {
    setUser({ planTier: 'pro_annual', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1' })
    world.subscription = subscription('pro_annual', { metadata: { cancelTo } })
    await send('charge.refunded', charge)
    expect(user().planTier).toBe(after)
  }
})

it('refunding a yearly plan and then cancelling it never ends in lifetime Pro', async () => {
  const charge = { id: 'ch_1', customer: 'cus_1', payment_intent: 'pi_1', amount: 9900, amount_refunded: 9900, refunded: true, metadata: {} }
  const old = subscription('pro_annual', { metadata: {} })
  world.subscription = old
  setUser({ planTier: 'pro_annual', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1' })
  await send('charge.refunded', charge)
  await send('customer.subscription.deleted', old)
  expect(user()).toMatchObject({ planTier: 'free', subscriptionStatus: 'canceled' })

  setUser({ planTier: 'pro_annual', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1' })
  await send('charge.dispute.created', { id: 'dp_1', payment_intent: 'pi_1', amount: 9900 })
  await send('customer.subscription.deleted', old)
  expect(user().planTier).toBe('free')
})

it.each([{ cancelTo: 'pro_lifetime' }, {}])('someone with lifetime Pro and a yearly plan (%o) loses only what was refunded', async (metadata) => {
  const charge = { id: 'ch_1', customer: 'cus_1', amount: 9900, amount_refunded: 9900, refunded: true, metadata: {} }
  world.subscription = subscription('pro_annual', { metadata })
  const both = { planTier: 'pro_annual', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1', stripePaymentIntentId: 'pi_lifetime' }
  setUser(both)
  await send('charge.refunded', { ...charge, payment_intent: 'pi_yearly' })
  await send('customer.subscription.deleted', world.subscription)
  expect(user().planTier).toBe('pro_lifetime')
  setUser(both)
  await send('charge.refunded', { ...charge, payment_intent: 'pi_lifetime' })
  await send('customer.subscription.deleted', world.subscription)
  expect(user().planTier).toBe('free')
})

it('refunding the difference for a bigger plan leaves the plan and tells us', async () => {
  setUser({ planTier: 'business', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1' })
  world.subscription = subscription('business')
  world.invoice = { id: 'in_1', billing_reason: 'subscription_update' }
  const charge = { id: 'ch_1', customer: 'cus_1', payment_intent: 'pi_up', amount: 5000, amount_refunded: 5000, refunded: true, metadata: {} }
  expect(await send('charge.refunded', charge)).toBe(200)
  expect(user().planTier).toBe('business')
  expect(told).toHaveLength(1)
  // A chargeback is not our choice: the plan ends.
  await send('charge.dispute.created', { id: 'dp_1', payment_intent: 'pi_up', amount: 5000 })
  expect(user().planTier).toBe('free')
  setUser({ planTier: 'business', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1' })
  world.invoice = { id: 'in_2', billing_reason: 'subscription_cycle' }
  await send('charge.refunded', charge)
  expect(user().planTier).toBe('free')
})

it('lifetime Pro survives a refund or chargeback of an older yearly plan', async () => {
  const both = { planTier: 'pro_lifetime', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1', stripePaymentIntentId: 'pi_lifetime' }
  setUser(both)
  await send('charge.refunded', { id: 'ch_1', customer: 'cus_1', payment_intent: 'pi_yearly', amount: 4900, amount_refunded: 4900, refunded: true, metadata: {} })
  await send('charge.dispute.created', { id: 'dp_1', payment_intent: 'pi_yearly', amount: 4900 })
  expect(user().planTier).toBe('pro_lifetime')
})

it('a refunded lifetime purchase leaves no mark, and its old event sent again gives nothing', async () => {
  const purchase = { id: 'cs_2', mode: 'payment', payment_status: 'paid', customer: 'cus_1', payment_intent: 'pi_1', amount_total: 9900, currency: 'usd', metadata: { userId: 'u1', billingCycle: 'one_time' } }
  await send('checkout.session.completed', purchase)
  expect(user()).toMatchObject({ planTier: 'pro_lifetime', stripePaymentIntentId: 'pi_1' })
  await send('charge.refunded', { id: 'ch_1', customer: 'cus_1', payment_intent: 'pi_1', amount: 9900, amount_refunded: 9900, refunded: true, metadata: {} })
  const after = { planTier: 'free', stripePaymentIntentId: null, loyaltyUpgradeEligible: false }
  expect(user()).toMatchObject(after)
  await send('checkout.session.completed', purchase)
  expect(user()).toMatchObject(after)
})

it('someone who owns Pro for life never drops to Starter, whatever they pick at Stripe', async () => {
  setUser({ planTier: 'business', stripeSubscriptionId: 'sub_1' })
  world.subscription = subscription('starter', { metadata: { cancelTo: 'pro_lifetime' } })
  await send('customer.subscription.updated', world.subscription)
  expect(user().planTier).toBe('pro_annual')
})

it('a chargeback is handled with the new pricing off, and comes again when Stripe cannot be asked whose it is', async () => {
  vi.stubEnv('NEW_PRICING_FROM', '')
  world.payment = null
  setUser({ planTier: 'pro_lifetime', stripeCustomerId: 'cus_1', stripePaymentIntentId: 'pi_1' })
  expect(await send('charge.dispute.created', { id: 'dp_1', payment_intent: 'pi_1', amount: 9900 })).toBe(500)
  expect(user().planTier).toBe('pro_lifetime')
  world.payment = { metadata: {}, customer: 'cus_1' }
  expect(await send('charge.dispute.created', { id: 'dp_1', payment_intent: 'pi_1', amount: 9900 })).toBe(200)
  expect(user().planTier).toBe('free')
})

it('a refund or chargeback comes again when the account cannot be looked up', async () => {
  setUser({ planTier: 'pro_annual', stripeCustomerId: 'cus_1' })
  world.tables.User.push({ ...user(), id: 'u2' })
  expect(await send('charge.dispute.created', { id: 'dp_1', payment_intent: 'pi_1', amount: 9900 })).toBe(500)
  expect(await send('charge.refunded', { id: 'ch_1', customer: 'cus_1', payment_intent: 'pi_1', amount: 9900, amount_refunded: 9900, refunded: true, metadata: {} })).toBe(500)
  expect(world.tables.User.map((u) => u.planTier)).toEqual(['pro_annual', 'pro_annual'])
})

it('a chargeback on a purchase without a customer at Stripe finds the account by its payment', async () => {
  setUser({ planTier: 'pro_lifetime', stripePaymentIntentId: 'pi_1' })
  world.tables.Payment = [{ userId: 'u1', status: 'succeeded' }]
  world.payment = { metadata: {}, customer: null }
  expect(await send('charge.dispute.created', { id: 'dp_1', payment_intent: 'pi_1', amount: 9900 })).toBe(200)
  expect(user().planTier).toBe('free')
  expect(world.tables.Payment[0].status).toBe('disputed')
})

it('still handles the one-time purchase and the old yearly price', async () => {
  vi.stubEnv('NEW_PRICING_FROM', '')
  await send('checkout.session.completed', { ...bought('pro_annual'), metadata: { userId: 'u1', billingCycle: 'annual' } })
  expect(user().planTier).toBe('pro_annual')
  await send('customer.subscription.updated', subscription('x', { items: { data: [{ price: { id: 'price_old_pro', lookup_key: null, metadata: {} } }] } }))
  expect(user().planTier).toBe('pro_annual')
  setUser({})
  await send('checkout.session.completed', { id: 'cs_2', mode: 'payment', payment_status: 'paid', customer: 'cus_1', payment_intent: 'pi_1', amount_total: 9900, currency: 'usd', metadata: { userId: 'u1', billingCycle: 'one_time' } })
  expect(user().planTier).toBe('pro_lifetime')
  expect(purged).toEqual([])
})
