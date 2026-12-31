import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Stripe from 'stripe'
import { PLAN_SETTINGS, includedViews, priceOf, type BillingPeriod, type MeteredPlan } from '@/lib/plan-settings'
import { loadUsage, settleAccount } from '@/lib/plan-usage'
import { MONTHLY_PRICE_KEYS, PRICE_KEYS } from '@/lib/stripe-plans'
import { fakeSupabase } from '@/lib/test-support/fake-supabase'
import { billingPeriod, moveUp } from '@/lib/usage-math'
import { planFunctions } from '../../../../scripts/pricing-demo-functions.mjs'

// Paying by the month, from the first bill to the last, through the real webhook. Only the
// rows and Stripe's answers are made up.
const world = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, rpcs: {} as Record<string, any>, subscriptions: {} as Record<string, any>, invoices: [] as any[], refunding: null as any, told: [] as string[] }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => fakeSupabase(world.tables, world.rpcs) }))
vi.mock('@/lib/audit-log', () => ({ logActivity: vi.fn(), AuditAction: {} }))
vi.mock('@/lib/admin-email', () => ({ notifyAdmins: async (subject: string) => (world.told.push(subject), true) }))
vi.mock('@/lib/dispute-evidence', () => ({ generateDisputeEvidence: vi.fn() }))
vi.mock('@/lib/banner-cache', () => ({ invalidateBannerCache: async () => {} }))
const real = new Stripe('sk_test_x')
vi.mock('@/lib/stripe-client', () => ({
  getStripe: () => ({
    webhooks: real.webhooks,
    subscriptions: { retrieve: async (id: string) => world.subscriptions[id] },
    paymentIntents: { retrieve: async () => ({ metadata: {} }) },
    invoices: { list: async ({ status }: any) => ({ data: world.invoices.filter((i) => !status || i.status === status).reverse() }) },
    invoicePayments: { list: async () => ({ data: world.refunding ? [{ invoice: world.refunding }] : [] }) },
  }),
}))
import { POST } from './route'

const SECRET = 'whsec_test'
const seconds = (day: string) => Date.parse(`${day}T15:00:00Z`) / 1000
const today = () => new Date().toISOString().slice(0, 10)
const at = (day: string) => vi.setSystemTime(new Date(`${day}T16:00:00Z`))
const views = (date: string, impressions: number) => void world.tables.banner_stats.push({ user_id: 'u1', banner_id: 'b1', date, impressions, accepts: impressions / 2, rejects: 0 })
const db = () => fakeSupabase(world.tables, world.rpcs) as any
const usage = () => loadUsage(db(), 'u1')
const user = () => world.tables.User[0]
const balance = () => world.tables.view_accounts[0].topup_balance

async function send(type: string, object: object, on = today()) {
  const payload = JSON.stringify({ id: 'evt', object: 'event', created: seconds(on), type, data: { object } })
  const signature = real.webhooks.generateTestHeaderString({ payload, secret: SECRET })
  return (await POST(new Request('http://x', { method: 'POST', body: payload, headers: { 'stripe-signature': signature } }) as any)).status
}

const idOf = (plan: string, period: BillingPeriod) => `price_${plan}_${period}`
/** As in Stripe: the price has its own lookup key and interval. Pro by the year is the old one, known by its id. */
const price = (plan: MeteredPlan, period: BillingPeriod) => ({
  id: idOf(plan, period), lookup_key: (period === 'month' ? MONTHLY_PRICE_KEYS : PRICE_KEYS)[plan] ?? null, metadata: {}, recurring: { interval: period, interval_count: 1 },
})
function subscribe(plan: MeteredPlan, period: BillingPeriod, anchor: string, extra = {}, id = 'sub_1') {
  return (world.subscriptions[id] = {
    id, status: 'active', metadata: { cancelTo: 'free' }, billing_cycle_anchor: seconds(anchor), cancel_at: null, cancel_at_period_end: false,
    items: { data: [{ price: price(plan, period), current_period_end: seconds(billingPeriod(anchor, today(), period).end) }] }, ...extra,
  })
}
type Reason = 'subscription_create' | 'subscription_cycle' | 'subscription_update'
/** `from`: what is given back for the plan before it. `proration`: a part of a period, not a whole one. */
function invoice(plan: MeteredPlan, period: BillingPeriod, reason: Reason, { status = 'paid', from = '', proration = false, day = today() } = {}) {
  const line = (id: string, amount: number, part: boolean) => ({ amount, period: { start: seconds(day) }, pricing: { price_details: { price: id } }, parent: { subscription_item_details: { proration: part } } })
  const made = {
    id: `in_${world.invoices.length + 1}`, status, billing_reason: reason, created: seconds(day), amount_paid: status === 'paid' ? 1200 : 0, currency: 'usd', customer: 'cus_1',
    lines: { data: [...(from ? [line(from, -300, true)] : []), line(idOf(plan, period), 1500, proration)] }, parent: { subscription_details: { subscription: 'sub_1' } },
  }
  world.invoices.push(made)
  return made
}
const checkout = (plan: MeteredPlan, period: BillingPeriod, more = {}) => ({
  id: 'cs_1', mode: 'subscription', payment_status: 'paid', subscription: 'sub_1', customer: 'cus_1', amount_total: priceOf(plan, period) * 100, currency: 'usd', payment_intent: 'pi_1',
  metadata: { userId: 'u1', planTier: plan, billingCycle: period === 'month' ? 'monthly' : 'annual', cancelTo: 'free' }, ...more,
})
async function buy(plan: MeteredPlan, day: string, period: BillingPeriod = 'month') {
  at(day)
  subscribe(plan, period, day)
  invoice(plan, period, 'subscription_create')
  expect(await send('checkout.session.completed', checkout(plan, period))).toBe(200)
}
/** Stripe tells about the bill and about the subscription, in either order. */
async function tell(bill: any, order: ('bill' | 'plan')[] = ['plan', 'bill']) {
  for (const what of order) expect(await send(what === 'bill' ? 'invoice.paid' : 'customer.subscription.updated', what === 'bill' ? bill : world.subscriptions.sub_1)).toBe(200)
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.stubEnv('STRIPE_WEBHOOK_SECRET', SECRET)
  vi.stubEnv('NEW_PRICING_FROM', '2027-02-10')
  vi.stubEnv('STRIPE_PRICE_ANNUAL', idOf('pro_annual', 'year'))
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  Object.assign(world, { invoices: [], subscriptions: {}, refunding: null, told: [] })
  world.tables = {
    User: [{ id: 'u1', email: 'u1@example.com', planTier: 'free', billingCycle: null, currentTeamId: null, stripeCustomerId: null, stripeSubscriptionId: null, createdAt: '2027-02-20', upgradedAt: null, stripePaymentIntentId: null }],
    SimpleBanners: [{ id: 'b1', userId: 'u1' }], Team: [], banner_stats: [], free_view_counts: [], view_accounts: [], view_periods: [], view_days: [], view_topups: [],
  }
  world.rpcs = planFunctions(() => world.tables)
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('buying by the month', () => {
  it.each(['starter', 'pro_annual', 'business', 'business_max'] as const)('%s: one month of views from that day, and the date it renews', async (plan) => {
    await buy(plan, '2027-03-10')
    expect(user()).toMatchObject({ planTier: plan, billingCycle: 'monthly', subscriptionEndsAt: '2027-04-10T15:00:00.000Z' })
    expect(await usage()).toMatchObject({
      billing: 'month', renewsOn: '2027-04-10', partYear: false,
      period: { kind: 'month', paid: true, start: '2027-03-10', end: '2027-04-10' }, limit: { included: PLAN_SETTINGS[plan].monthlyViews },
    })
  })

  it('goes by the price at Stripe, not by the amount or what the payment page wrote down', async () => {
    at('2027-03-10')
    subscribe('starter', 'month', '2027-03-10')
    // With a yearly note and a yearly amount on it.
    expect(await send('checkout.session.completed', checkout('starter', 'year', { amount_total: 700 }))).toBe(200)
    expect(user().billingCycle).toBe('monthly')
    expect((await usage()).limit!.included).toBe(includedViews('starter', 'month'))
  })

  it('a message about buying that comes after they moved up: the bigger plan, once that is paid', async () => {
    at('2027-03-10')
    subscribe('business', 'month', '2027-03-10')
    invoice('starter', 'month', 'subscription_create')
    const bill = invoice('business', 'month', 'subscription_update', { from: idOf('starter', 'month'), proration: true, status: 'open' })
    await send('checkout.session.completed', checkout('starter', 'month'))
    expect(user().planTier).toBe('starter')
    Object.assign(user(), { planTier: 'free', stripeSubscriptionId: null })
    world.tables.Payment = []
    Object.assign(bill, { status: 'paid', amount_paid: 1800 })
    await send('checkout.session.completed', checkout('starter', 'month'))
    expect(user()).toMatchObject({ planTier: 'business', billingCycle: 'monthly' })
  })

  it('by the year is as it was', async () => {
    await buy('starter', '2027-03-10', 'year')
    expect(user()).toMatchObject({ planTier: 'starter', billingCycle: 'annual', subscriptionEndsAt: '2028-03-10T15:00:00.000Z' })
    expect(await usage()).toMatchObject({ billing: 'year', renewsOn: null, limit: { included: includedViews('starter') } })
  })

  it('refuses an amount no monthly plan costs', async () => {
    at('2027-03-10')
    subscribe('pro_annual', 'month', '2027-03-10')
    expect(await send('checkout.session.completed', checkout('pro_annual', 'month', { amount_total: 9900 }))).toBe(400)
    expect(user().planTier).toBe('free')
  })

  it('tells us when someone paid on two payment pages', async () => {
    await buy('starter', '2027-03-10')
    subscribe('starter', 'year', '2027-03-10', {}, 'sub_2')
    await send('checkout.session.completed', checkout('starter', 'year', { id: 'cs_2', subscription: 'sub_2' }))
    expect(world.told).toEqual(['cookie-banner.ca: u1@example.com pays for two plans'])
  })
})

describe('the months after', () => {
  it('each bill starts the views again, nothing carries over, and extra views stay', async () => {
    await buy('starter', '2027-03-10')
    world.tables.view_accounts[0].topup_balance = 25_000
    views('2027-03-20', 14_000)
    at('2027-04-09')
    expect((await usage()).limit).toMatchObject({ left: 21_000, topupLeft: 21_000 })
    await settleAccount(db(), 'u1')
    at('2027-04-10')
    subscribe('starter', 'month', '2027-03-10')
    await tell(invoice('starter', 'month', 'subscription_cycle'))
    expect(await usage()).toMatchObject({ used: 0, period: { start: '2027-04-10', end: '2027-05-10' }, renewsOn: '2027-05-10', limit: { included: 10_000, topupLeft: 21_000 } })
    // A quiet month leaves nothing for the next one.
    at('2027-05-10')
    expect((await usage()).limit).toMatchObject({ included: 10_000, left: 31_000 })
  })

  it('from the 31st: short months end early and the 31st comes back', async () => {
    await buy('starter', '2027-03-31')
    const spans = []
    for (const day of ['2027-04-29', '2027-04-30', '2027-05-30', '2027-05-31', '2028-02-29']) {
      at(day)
      const { start, end } = (await usage()).period
      spans.push(`${start} ${end}`)
    }
    expect(spans).toEqual(['2027-03-31 2027-04-30', '2027-04-30 2027-05-31', '2027-04-30 2027-05-31', '2027-05-31 2027-06-30', '2028-02-29 2028-03-31'])
  })

  it('a renewal that fails keeps the plan on and says a payment is due; paying it late moves nothing', async () => {
    await buy('pro_annual', '2027-03-10')
    at('2027-04-10')
    subscribe('pro_annual', 'month', '2027-03-10', { status: 'past_due' })
    const bill = invoice('pro_annual', 'month', 'subscription_cycle', { status: 'open' })
    await tell(bill, ['plan'])
    expect(await usage()).toMatchObject({ plan: 'pro_annual', paymentDue: true, renewsOn: null })
    at('2027-04-14')
    world.subscriptions.sub_1.status = 'active'
    Object.assign(bill, { status: 'paid', amount_paid: 1200 })
    await tell(bill)
    expect(await usage()).toMatchObject({ paymentDue: false, period: { start: '2027-04-10', end: '2027-05-10' } })
  })

  it('an old message about the month before does not hide a payment that failed since', async () => {
    await buy('pro_annual', '2027-03-10')
    at('2027-04-10')
    subscribe('pro_annual', 'month', '2027-03-10')
    const april = invoice('pro_annual', 'month', 'subscription_cycle')
    await tell(april)
    at('2027-05-10')
    subscribe('pro_annual', 'month', '2027-03-10', { status: 'past_due' })
    await tell(invoice('pro_annual', 'month', 'subscription_cycle', { status: 'open' }), ['plan'])
    const before = user().subscriptionEndsAt
    await tell(april, ['bill'])
    expect(user()).toMatchObject({ subscriptionStatus: 'past_due', subscriptionEndsAt: before })
  })

  it('cancelling runs out the month that was paid for, then Free', async () => {
    await buy('pro_annual', '2027-03-10')
    at('2027-03-20')
    subscribe('pro_annual', 'month', '2027-03-10', { cancel_at_period_end: true, cancel_at: seconds('2027-04-10') })
    await send('customer.subscription.updated', world.subscriptions.sub_1)
    expect(await usage()).toMatchObject({ plan: 'pro_annual', ends: { on: '2027-04-10', then: 'free' }, renewsOn: null })
    at('2027-04-10')
    world.subscriptions.sub_1.status = 'canceled'
    await send('customer.subscription.deleted', world.subscriptions.sub_1)
    expect(user()).toMatchObject({ planTier: 'free', billingCycle: null })
    expect((await usage()).period).toMatchObject({ kind: 'month', paid: false, countFrom: '2027-04-10' })
  })
})

describe('a bigger plan, still by the month', () => {
  async function pick(day: string, status = 'paid') {
    at(day)
    subscribe('business', 'month', '2027-03-10', { status: status === 'paid' ? 'active' : 'past_due' })
    return invoice('business', 'month', 'subscription_update', { from: idOf('starter', 'month'), proration: true, status })
  }

  it.each([[['plan', 'bill']], [['bill', 'plan']], [['plan', 'bill', 'bill', 'plan']]] as const)('adds the difference for the days left, once (%o)', async (order) => {
    await buy('starter', '2027-03-10')
    const { views: promised } = moveUp('starter', 'business', (await usage()).period, '2027-03-25', 'month')
    await tell(await pick('2027-03-25'), [...order])
    expect(await usage()).toMatchObject({ plan: 'business', billing: 'month', partYear: true, period: { start: '2027-03-10' }, limit: { included: 10_000 + promised } })
    at('2027-04-10')
    expect(await usage()).toMatchObject({ partYear: false, limit: { included: 1_000_000 } })
  })

  it('waits until it is paid', async () => {
    await buy('starter', '2027-03-10')
    const bill = await pick('2027-03-25', 'open')
    await tell(bill, ['plan'])
    expect(await usage()).toMatchObject({ plan: 'starter', paymentDue: true, limit: { included: 10_000 } })
    world.subscriptions.sub_1.status = 'active'
    await send('customer.subscription.updated', world.subscriptions.sub_1)
    expect(user().planTier).toBe('starter')
    Object.assign(bill, { status: 'paid', amount_paid: 900 })
    await tell(bill, ['bill'])
    expect(user().planTier).toBe('business')
  })
})

describe('from monthly to yearly', () => {
  function toYear(plan: MeteredPlan, from: MeteredPlan, day: string, status = 'paid') {
    at(day)
    subscribe(plan, 'year', day, { status: status === 'paid' ? 'active' : 'past_due' })
    return invoice(plan, 'year', 'subscription_update', { from: idOf(from, 'month'), status })
  }

  it.each([['starter', ['plan', 'bill']], ['starter', ['bill', 'plan', 'plan']], ['business', ['plan', 'bill']]] as const)('%s: a whole year from that day, once (%o)', async (plan, order) => {
    await buy('starter', '2027-03-10')
    views('2027-03-15', 4_000)
    await tell(toYear(plan, 'starter', '2027-03-20'), [...order])
    expect(user()).toMatchObject({ planTier: plan, billingCycle: 'annual', subscriptionEndsAt: '2028-03-20T15:00:00.000Z' })
    expect(await usage()).toMatchObject({ used: 0, billing: 'year', partYear: false, period: { kind: 'year', start: '2027-03-20', end: '2028-03-20' }, limit: { included: includedViews(plan) } })
    expect(world.tables.view_periods.find((p) => p.starts_on === '2027-03-10')).toMatchObject({ views: 4_000 })
  })

  it('counts views from that day in the year only, and gives back extra views the month took for them', async () => {
    await buy('starter', '2027-03-10')
    world.tables.view_accounts[0].topup_balance = 25_000
    views('2027-03-15', 12_000)
    views('2027-03-20', 5_000)
    at('2027-03-20')
    await settleAccount(db(), 'u1')
    expect(balance()).toBe(18_000)
    await tell(toYear('starter', 'starter', '2027-03-20'))
    expect(balance()).toBe(23_000)
    expect(await usage()).toMatchObject({ used: 5_000, limit: { topupLeft: 23_000 } })
  })

  it('on the day the month started: that month becomes the year', async () => {
    await buy('starter', '2027-03-10')
    views('2027-03-10', 500)
    await tell(toYear('starter', 'starter', '2027-03-10'))
    expect(world.tables.view_periods.filter((p) => p.kind === 'year')).toHaveLength(1)
    expect(await usage()).toMatchObject({ used: 500, limit: { included: 120_000 }, period: { end: '2028-03-10' } })
  })

  it('a card that fails leaves the monthly plan, its month and its dates as they were, until it is paid', async () => {
    await buy('starter', '2027-03-10')
    const bill = toYear('starter', 'starter', '2027-03-20', 'open')
    await tell(bill, ['plan'])
    world.subscriptions.sub_1.status = 'active'
    await tell(bill, ['plan'])
    expect(user()).toMatchObject({ billingCycle: 'monthly', subscriptionEndsAt: '2027-04-10T15:00:00.000Z' })
    expect(await usage()).toMatchObject({ billing: 'month', period: { start: '2027-03-10' }, limit: { included: 10_000 } })
    at('2027-03-22')
    Object.assign(bill, { status: 'paid', amount_paid: 4300 })
    await tell(bill, ['bill'])
    expect(await usage()).toMatchObject({ billing: 'year', period: { start: '2027-03-20' } })
  })

  it('also waits for its payment when the new pricing was switched off in between', async () => {
    await buy('starter', '2027-03-10')
    const bill = toYear('starter', 'starter', '2027-03-20', 'open')
    world.subscriptions.sub_1.status = 'active'
    vi.stubEnv('NEW_PRICING_FROM', '')
    await tell(bill, ['plan'])
    expect(user().billingCycle).toBe('monthly')
  })

  it('a subscription that keeps its old billing date: the year ends when Stripe says', async () => {
    await buy('starter', '2027-03-10')
    const bill = toYear('starter', 'starter', '2027-03-20')
    Object.assign(world.subscriptions.sub_1, { billing_cycle_anchor: seconds('2027-03-10') })
    await tell(bill)
    expect((await usage()).period).toMatchObject({ kind: 'year', end: '2028-03-20' })
  })
})

it('from yearly to monthly when the paid year ends: a month of views from then on', async () => {
  await buy('pro_annual', '2027-03-10', 'year')
  // Picked during the year: Stripe keeps the yearly price until the end, so nothing changes.
  at('2027-06-01')
  await send('customer.subscription.updated', world.subscriptions.sub_1)
  expect(await usage()).toMatchObject({ billing: 'year', limit: { included: 3_000_000 } })
  at('2028-03-10')
  subscribe('pro_annual', 'month', '2028-03-10')
  await tell(invoice('pro_annual', 'month', 'subscription_update'))
  expect(user()).toMatchObject({ billingCycle: 'monthly', subscriptionEndsAt: '2028-04-10T15:00:00.000Z' })
  expect(await usage()).toMatchObject({ billing: 'month', period: { start: '2028-03-10', end: '2028-04-10' }, limit: { included: 250_000 } })
  expect(world.told).toEqual([])
})

it('a yearly discount that comes along to a monthly plan is something we hear about', async () => {
  await buy('pro_annual', '2027-03-10', 'year')
  at('2028-03-10')
  subscribe('pro_annual', 'month', '2028-03-10', { discounts: ['di_1'] })
  await tell(invoice('pro_annual', 'month', 'subscription_cycle'))
  expect(world.told).toEqual(['cookie-banner.ca: u1@example.com went to a monthly plan with a discount on it'])
})

describe('refunds', () => {
  const charge = { id: 'ch_1', customer: 'cus_1', payment_intent: 'pi_x', amount: 1200, amount_refunded: 1200, refunded: true, metadata: {} }
  const refund = (what: any) => { world.refunding = what; return send('charge.refunded', charge) }
  const renew = (day: string) => { at(day); subscribe('pro_annual', 'month', '2027-03-10'); return invoice('pro_annual', 'month', 'subscription_cycle') }

  it('of the month they are in ends the plan', async () => {
    await buy('pro_annual', '2027-03-10')
    const bill = renew('2027-04-10')
    await tell(bill)
    await refund(bill)
    expect(user().planTier).toBe('free')
  })

  it('of an earlier month leaves the one they paid for since, and tells us', async () => {
    await buy('pro_annual', '2027-03-10')
    await tell(renew('2027-04-10'))
    await refund(world.invoices[0])
    expect(user().planTier).toBe('pro_annual')
    expect(world.told).toEqual(['cookie-banner.ca: an earlier payment of u1@example.com was refunded'])
  })

  it('of a monthly payment after going yearly leaves the year; of the year itself ends it', async () => {
    await buy('pro_annual', '2027-03-10')
    at('2027-03-20')
    subscribe('pro_annual', 'year', '2027-03-20')
    const year = invoice('pro_annual', 'year', 'subscription_update', { from: idOf('pro_annual', 'month') })
    await tell(year)
    await refund(world.invoices[0])
    expect(user()).toMatchObject({ planTier: 'pro_annual', billingCycle: 'annual' })
    await refund(year)
    expect(user()).toMatchObject({ planTier: 'free', billingCycle: null })
  })

  it('and a subscription that was left running: we hear when it charges again', async () => {
    await buy('pro_annual', '2027-03-10')
    await refund(world.invoices[0])
    await tell(renew('2027-04-10'), ['bill'])
    expect(user().planTier).toBe('free')
    expect(world.told).toEqual(['cookie-banner.ca: u1@example.com was charged without having a plan'])
  })
})
