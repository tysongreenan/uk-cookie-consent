import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Stripe from 'stripe'
import { includedViews, type MeteredPlan } from '@/lib/plan-settings'
import { loadUsage, settleAccount } from '@/lib/plan-usage'
import { fakeSupabase } from '@/lib/test-support/fake-supabase'
import { billingYear, moveUp } from '@/lib/usage-math'
import { planFunctions } from '../../../../scripts/pricing-demo-functions.mjs'

// What a customer's total of views does from the day they buy to the day they leave. Real
// webhook code, real sums; only the lists of rows and Stripe's answers are made up.
const world = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, rpcs: {} as Record<string, any>, subscription: null as any, invoices: [] as any[] }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => fakeSupabase(world.tables, world.rpcs) }))
vi.mock('@/lib/audit-log', () => ({ logActivity: vi.fn(), AuditAction: {} }))
vi.mock('@/lib/admin-email', () => ({ notifyAdmins: async () => true }))
vi.mock('@/lib/dispute-evidence', () => ({ generateDisputeEvidence: vi.fn() }))
vi.mock('@/lib/banner-cache', () => ({ invalidateBannerCache: async () => {} }))
const real = new Stripe('sk_test_x')
vi.mock('@/lib/stripe-client', () => ({
  getStripe: () => ({
    webhooks: real.webhooks,
    subscriptions: { retrieve: async () => world.subscription },
    paymentIntents: { retrieve: async () => ({ metadata: {} }) },
    // Newest first, as Stripe gives them.
    invoices: { list: async () => ({ data: [...world.invoices].reverse() }) },
    invoicePayments: { list: async () => ({ data: [] }) },
  }),
}))
import { POST } from './route'

const SECRET = 'whsec_test'
const seconds = (day: string) => Date.parse(`${day}T15:00:00Z`) / 1000
const STARTER = includedViews('starter')
const PRO = includedViews('pro_annual')

const at = (day: string) => vi.setSystemTime(new Date(`${day}T16:00:00Z`))
/** `on`: when it happened at Stripe, for a message that arrives late. */
async function send(type: string, object: object, on?: string) {
  const payload = JSON.stringify({ id: 'evt', object: 'event', created: on ? seconds(on) : Math.floor(Date.now() / 1000), type, data: { object } })
  const signature = real.webhooks.generateTestHeaderString({ payload, secret: SECRET })
  return (await POST(new Request('http://x', { method: 'POST', body: payload, headers: { 'stripe-signature': signature } }) as any)).status
}
const subscription = (plan: string, anchor: string, extra = {}) => ({
  id: 'sub_1', status: 'active', metadata: { cancelTo: 'free' }, billing_cycle_anchor: seconds(anchor),
  items: { data: [{ price: { id: `price_${plan}`, lookup_key: null, metadata: { plan } }, current_period_end: seconds(billingYear(anchor, new Date().toISOString().slice(0, 10)).end) }] }, ...extra,
})
const checkout = (plan: MeteredPlan) => ({
  id: 'cs_1', mode: 'subscription', payment_status: 'paid', subscription: 'sub_1', customer: 'cus_1', amount_total: 4900, currency: 'usd', payment_intent: 'pi_1',
  metadata: { userId: 'u1', planTier: plan, billingCycle: 'annual', cancelTo: 'free' },
})
const charge = { id: 'ch_1', customer: 'cus_1', payment_intent: 'pi_1', amount: 4900, amount_refunded: 4900, refunded: true, metadata: {} }
const renewal = { id: 'in_1', amount_paid: 4900, currency: 'usd', customer: 'cus_1', billing_reason: 'subscription_cycle', parent: { subscription_details: { subscription: 'sub_1' } } }

const views = (date: string, impressions: number) => void world.tables.banner_stats.push({ user_id: 'u1', banner_id: 'b1', date, impressions, accepts: impressions / 2, rejects: 0 })
const db = () => fakeSupabase(world.tables, world.rpcs) as any
const usage = () => loadUsage(db(), 'u1')
const has = async () => (await usage()).limit?.included ?? null
const user = () => world.tables.User[0]

/** What Stripe charges on `day` for `to`, with what is given back for `from`. */
function invoice(to: string, day: string, status = 'paid', from?: string, billing_reason = from ? 'subscription_update' : 'subscription_cycle') {
  const line = (plan: string, amount: number) => ({ amount, period: { start: seconds(day) }, pricing: { price_details: { price: `price_${plan}` } } })
  const made = {
    id: `in_${world.invoices.length + 2}`, status, billing_reason, amount_paid: 1000, currency: 'usd', customer: 'cus_1',
    lines: { data: [...(from ? [line(from, -500)] : []), line(to, 1500)] }, parent: { subscription_details: { subscription: 'sub_1' } },
  }
  world.invoices.push(made)
  return made
}
async function buy(plan: MeteredPlan, day: string) {
  at(day)
  world.subscription = subscription(plan, day)
  invoice(plan, day, 'paid', undefined, 'subscription_create')
  expect(await send('checkout.session.completed', checkout(plan))).toBe(200)
}
async function change(to: string, anchor: string, day: string, arrives = day) {
  at(arrives)
  world.subscription = subscription(to, anchor)
  invoice(to, day, 'paid', user().planTier)
  expect(await send('customer.subscription.updated', world.subscription, day)).toBe(200)
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.stubEnv('STRIPE_WEBHOOK_SECRET', SECRET)
  vi.stubEnv('NEW_PRICING_FROM', '2027-02-10')
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  world.invoices = []
  world.tables = {
    User: [{ id: 'u1', email: 'u1@example.com', planTier: 'free', currentTeamId: null, stripeCustomerId: null, stripeSubscriptionId: null, createdAt: '2027-02-20', upgradedAt: null, stripePaymentIntentId: null }],
    SimpleBanners: [{ id: 'b1', userId: 'u1' }], Team: [], banner_stats: [], free_view_counts: [], view_accounts: [], view_periods: [], view_days: [], view_topups: [],
  }
  world.rpcs = planFunctions(() => world.tables)
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('buying', () => {
  it('Free to paid partway through a month: a whole year from that day, nothing from before it', async () => {
    at('2027-03-10')
    views('2027-03-09', 4_000)
    await settleAccount(db(), 'u1')
    world.tables.view_periods[0].stops_at = '2027-03-09T00:00:00Z'
    await buy('starter', '2027-03-10')
    views('2027-03-10', 30)
    expect(await usage()).toMatchObject({ used: 30, resetsOn: '2028-03-10', limit: { included: STARTER, status: 'fine' }, partYear: false })
    expect(world.tables.view_periods.every((p) => !p.stops_at)).toBe(true)
    expect(user().subscriptionEndsAt.slice(0, 10)).toBe('2028-03-10')
  })

  it('goes by the day Stripe has, also when the message is two days late, or sent again after a move', async () => {
    at('2027-03-12')
    views('2027-03-11', 500)
    world.subscription = subscription('starter', '2027-03-10')
    await send('checkout.session.completed', checkout('starter'), '2027-03-10')
    expect(await usage()).toMatchObject({ used: 500, period: { start: '2027-03-10', end: '2028-03-10' } })
    await change('pro_annual', '2027-03-10', '2027-09-10')
    const after = await has()
    await send('checkout.session.completed', checkout('starter'), '2027-03-10')
    expect(await has()).toBe(after)
  })

  it('someone over their year who adds a pack is fine until that pack is nearly used', async () => {
    await buy('starter', '2027-03-10')
    views('2027-04-10', 130_000)
    at('2027-04-11')
    await settleAccount(db(), 'u1')
    expect((await usage())!.limit).toMatchObject({ status: 'over', left: 0 })
    await db().rpc('credit_view_topup', { p_account_id: 'u1', p_kind: 'year', p_starts_on: '2027-03-10', p_session_id: 'cs_t', p_payment_intent_id: 'pi_t', p_views: 25_000, p_amount_cents: 500, p_currency: 'usd' })
    expect((await usage())!.limit).toMatchObject({ status: 'fine', left: 25_000, topupLeft: 25_000 })
    views('2027-04-12', 21_000)
    at('2027-04-13')
    expect((await usage())!.limit).toMatchObject({ status: 'near', left: 4_000, topupUsed: 21_000 })
  })

  it('an old purchase message about a plan that is over gives nothing', async () => {
    at('2027-05-01')
    world.subscription = subscription('pro_annual', '2027-03-10', { status: 'canceled' })
    expect(await send('checkout.session.completed', checkout('pro_annual'), '2027-03-10')).toBe(200)
    expect(user().planTier).toBe('free')
    expect(world.tables.view_periods).toEqual([])
  })
})

describe('moving to another plan', () => {
  it('up on the last day of the year adds one day of the difference, not a year', async () => {
    await buy('starter', '2027-03-10')
    await change('pro_annual', '2027-03-10', '2028-03-09')
    expect(await has()).toBe(STARTER + Math.round((PRO - STARTER) / 366))
  })

  it('adds what the page said, once, however often and in whatever order the messages come', async () => {
    await buy('starter', '2027-03-10')
    at('2027-09-01')
    const { views: promised } = moveUp('starter', 'business', (await usage()).period, '2027-09-01')
    world.subscription = subscription('business', '2027-03-10')
    invoice('business', '2027-09-01', 'paid', 'starter')
    // Two changes in one minute: the older message arrives last.
    await send('customer.subscription.updated', subscription('business', '2027-03-10'))
    await send('customer.subscription.updated', subscription('pro_annual', '2027-03-10'))
    await send('customer.subscription.updated', subscription('business', '2027-03-10'))
    expect(user().planTier).toBe('business')
    expect(await has()).toBe(STARTER + promised)
  })

  it('a message that failed halfway and comes again adds nothing twice', async () => {
    await buy('starter', '2027-03-10')
    at('2027-09-01')
    world.subscription = subscription('pro_annual', '2027-03-10')
    invoice('pro_annual', '2027-09-01', 'paid', 'starter')
    const { User } = world.tables
    // The plan itself could not be saved.
    const locked = { ...User[0] }
    await send('customer.subscription.updated', world.subscription)
    const once = await has()
    Object.assign(User[0], locked)
    await send('customer.subscription.updated', world.subscription, '2027-09-01')
    expect(user().planTier).toBe('pro_annual')
    expect(await has()).toBe(once)
  })

  it('a late message counts from the day it happened', async () => {
    await buy('starter', '2027-03-10')
    await change('pro_annual', '2027-03-10', '2027-09-01', '2027-09-04')
    expect(await has()).toBe(STARTER + moveUp('starter', 'pro_annual', billingYear('2027-03-10', '2027-09-01'), '2027-09-01').views)
  })

  it('a message that arrives after the renewal gives the new year its whole total', async () => {
    await buy('starter', '2027-03-10')
    at('2028-03-10')
    await settleAccount(db(), 'u1')
    await change('pro_annual', '2027-03-10', '2028-03-08', '2028-03-11')
    expect(await usage()).toMatchObject({ limit: { included: PRO }, partYear: false })
    expect(world.tables.view_periods.find((p) => p.starts_on === '2027-03-10').allowance).toBeLessThan(STARTER + 20_000)
  })

  it('down at the renewal: the new year has the smaller total, the old one is left alone', async () => {
    await buy('pro_annual', '2027-03-10')
    at('2028-03-10')
    // The daily look can come before the message.
    await settleAccount(db(), 'u1')
    await change('starter', '2027-03-10', '2028-03-10')
    expect(await usage()).toMatchObject({ plan: 'starter', limit: { included: STARTER }, partYear: false })
    expect(world.tables.view_periods.find((p) => p.starts_on === '2027-03-10').allowance).toBe(PRO)
  })
})

describe('a bigger plan and its payment', () => {
  const DAY = '2027-09-01'
  const promised = () => STARTER + moveUp('starter', 'business', billingYear('2027-03-10', DAY), DAY).views
  /** Stripe has changed the plan; the bill is as given. */
  async function pick(status: string, sub = {}) {
    await buy('starter', '2027-03-10')
    at(DAY)
    world.subscription = subscription('business', '2027-03-10', sub)
    return invoice('business', DAY, status, 'starter')
  }
  const changed = () => send('customer.subscription.updated', world.subscription)
  const has2 = async () => [user().planTier, await has()]

  it('gives nothing while the bill is open, and all of it once it is paid', async () => {
    const bill = await pick('open')
    expect(await changed()).toBe(200)
    expect(await has2()).toEqual(['starter', STARTER])
    bill.status = 'paid'
    expect(await send('invoice.paid', bill)).toBe(200)
    expect(await has2()).toEqual(['business', promised()])
  })

  it('the same when the payment is heard of first, and when every message comes twice', async () => {
    const bill = await pick('paid')
    await send('invoice.paid', bill)
    expect(await has2()).toEqual(['business', promised()])
    for (let i = 0; i < 2; i++) {
      await changed()
      await send('invoice.paid', bill)
    }
    expect(await has2()).toEqual(['business', promised()])
  })

  it.each(['open', 'uncollectible', 'draft', 'void'])('a payment that never works gives nothing: %s', async (status) => {
    await pick(status, { status: 'past_due' })
    await changed()
    world.subscription.status = 'active'
    await changed()
    expect(await has2()).toEqual(['starter', STARTER])
  })

  it('a payment that works a week later counts from the day they moved, which is what they paid for', async () => {
    const bill = await pick('open', { status: 'past_due' })
    await changed()
    expect((await usage()).paymentDue).toBe(true)
    at('2027-09-08')
    bill.status = 'paid'
    // The payment is heard of while Stripe still has the plan as past due.
    await send('invoice.paid', bill)
    expect(await has2()).toEqual(['starter', STARTER])
    world.subscription.status = 'active'
    await changed()
    expect(await has2()).toEqual(['business', promised()])
    expect((await usage()).paymentDue).toBe(false)
  })

  it('where Stripe keeps the old plan until the money is in, the last message brings the new one', async () => {
    const bill = await pick('paid')
    world.subscription = subscription('starter', '2027-03-10')
    await send('invoice.paid', bill)
    expect(await has2()).toEqual(['starter', STARTER])
    world.subscription = subscription('business', '2027-03-10')
    await changed()
    expect(await has2()).toEqual(['business', promised()])
  })

  it('without a bill for it there is nothing to go by, so nothing is given', async () => {
    await pick('open')
    world.invoices.pop()
    await changed()
    expect(await has2()).toEqual(['starter', STARTER])
  })

  it('up in two steps with only the second paid gives nothing', async () => {
    await buy('starter', '2027-03-10')
    at(DAY)
    invoice('pro_annual', DAY, 'open', 'starter')
    const second = invoice('business', DAY, 'paid', 'pro_annual')
    world.subscription = subscription('business', '2027-03-10')
    await changed()
    await send('invoice.paid', second)
    expect(await has2()).toEqual(['starter', STARTER])
  })

  it('going up unpaid, back, and up again on the credit that left gives nothing until the first bill is paid', async () => {
    const first = await pick('open')
    await changed()
    invoice('starter', '2027-09-02', 'paid', 'business')
    await change('business', '2027-03-10', '2027-09-03')
    expect(await has2()).toEqual(['starter', STARTER])
    first.status = 'paid'
    await send('invoice.paid', first)
    expect(user().planTier).toBe('business')
    expect(await has()).toBe(STARTER + moveUp('starter', 'business', billingYear('2027-03-10', DAY), '2027-09-03').views)
  })

  it('up, down and up again, all paid, counts the last move from its own day', async () => {
    await buy('starter', '2027-03-10')
    await change('business', '2027-03-10', '2027-04-01')
    await change('starter', '2027-03-10', '2027-06-01')
    const before = await has()
    await change('business', '2027-03-10', '2027-09-01')
    expect(await has()).toBe(before! + moveUp('starter', 'business', billingYear('2027-03-10', DAY), DAY).views)
  })

  it('a renewal at the bigger price gives the new year, not the old one, and only without an unpaid change before it', async () => {
    const bill = await pick('open')
    await changed()
    at('2028-03-10')
    await settleAccount(db(), 'u1')
    const next = invoice('business', '2028-03-10')
    await send('invoice.paid', next)
    expect(user().planTier).toBe('starter')
    bill.status = 'void'
    await send('invoice.paid', next)
    expect(user().planTier).toBe('business')
    expect(await usage()).toMatchObject({ limit: { included: includedViews('business') }, partYear: false })
    expect(world.tables.view_periods.find((p) => p.starts_on === '2027-03-10').allowance).toBe(STARTER)
  })

  it('the difference is paid but the renewal is not: nothing until both are, and a year written off long ago does not count', async () => {
    await buy('starter', '2025-03-10')
    invoice('starter', '2026-03-10', 'uncollectible')
    const year = invoice('starter', '2027-03-10', 'open')
    at(DAY)
    invoice('business', DAY, 'paid', 'starter')
    world.subscription = subscription('business', '2025-03-10')
    await changed()
    expect(user().planTier).toBe('starter')
    year.status = 'paid'
    await send('invoice.paid', year)
    expect(user().planTier).toBe('business')
  })

  it('down and up again without any bill for it gives nothing extra', async () => {
    await buy('business', '2027-03-10')
    at('2027-06-01')
    world.subscription = subscription('starter', '2027-03-10')
    await changed()
    const before = await has()
    at(DAY)
    world.subscription = subscription('business', '2027-03-10')
    await changed()
    expect(await has2()).toEqual(['starter', before])
  })

  it('a discount that makes the difference zero still counts as paid', async () => {
    const bill = await pick('paid')
    bill.lines.data = [
      { ...bill.lines.data[0], amount: 0, parent: { subscription_item_details: { proration_details: { credited_items: {} } } } } as any,
      { ...bill.lines.data[1], amount: 0 },
    ]
    await changed()
    expect(await has2()).toEqual(['business', promised()])
  })

  it('having paid for the bigger plan once does not count after going down, when the new bill was called off', async () => {
    await buy('starter', '2027-03-10')
    await change('business', '2027-03-10', '2027-04-01')
    await change('starter', '2027-03-10', '2027-06-01')
    const before = await has()
    invoice('business', DAY, 'void', 'starter')
    at(DAY)
    world.subscription = subscription('business', '2027-03-10')
    await changed()
    expect(await has2()).toEqual(['starter', before])
  })

  it('down still counts at once, with no payment to wait for', async () => {
    await buy('business', '2027-03-10')
    at(DAY)
    world.subscription = subscription('starter', '2027-03-10')
    world.invoices = []
    await changed()
    expect(user().planTier).toBe('starter')
  })
})

describe('renewing', () => {
  it('starts again on the day, with no message at all', async () => {
    await buy('starter', '2027-03-10')
    views('2028-03-09', STARTER * 2)
    views('2028-03-10', 5)
    at('2028-03-09')
    expect((await usage()).limit!.status).toBe('over')
    at('2028-03-10')
    expect(await usage()).toMatchObject({ used: 5, resetsOn: '2029-03-10', limit: { included: STARTER, status: 'fine' } })
  })

  it('a payment that fails and comes three weeks late moves nothing', async () => {
    await buy('starter', '2027-03-10')
    at('2028-03-10')
    world.subscription = subscription('starter', '2027-03-10', { status: 'past_due' })
    await send('customer.subscription.updated', world.subscription)
    expect(await usage()).toMatchObject({ plan: 'starter', period: { start: '2028-03-10' } })
    at('2028-03-31')
    world.subscription = subscription('starter', '2027-03-10')
    await send('invoice.paid', renewal)
    await send('invoice.paid', renewal)
    expect(await usage()).toMatchObject({ period: { start: '2028-03-10', end: '2029-03-10' }, limit: { included: STARTER } })
    expect(user()).toMatchObject({ subscriptionStatus: 'active' })
    expect(user().subscriptionEndsAt.slice(0, 10)).toBe('2029-03-10')
  })
})

describe('leaving', () => {
  const free = async (day: string) => {
    expect(user().planTier).toBe('free')
    expect(await usage()).toMatchObject({ period: { kind: 'month', countFrom: day }, limit: { included: includedViews('free'), status: 'fine' } })
  }

  it('cancelled: the total stays until the last day, then Free counts from there', async () => {
    await buy('pro_annual', '2027-03-10')
    views('2028-03-05', 90_000)
    at('2028-03-05')
    world.subscription = subscription('pro_annual', '2027-03-10', { cancel_at_period_end: true })
    await send('customer.subscription.updated', world.subscription)
    expect(await usage()).toMatchObject({ limit: { included: PRO }, ends: { on: '2028-03-10', then: 'free' } })
    at('2028-03-10')
    await send('customer.subscription.deleted', subscription('pro_annual', '2027-03-10', { status: 'canceled' }))
    await free('2028-03-10')
    // The year is closed with its last count and no next one was started.
    expect(world.tables.view_periods.filter((p) => p.kind === 'year')).toMatchObject([{ starts_on: '2027-03-10', views: 90_000 }])
    at('2028-04-02')
    expect((await usage()).period).toMatchObject({ start: '2028-04-01', countFrom: '2028-04-01' })
  })

  it.each([
    ['refund', 'charge.refunded', charge],
    ['chargeback', 'charge.dispute.created', { id: 'dp_1', customer: 'cus_1', payment_intent: 'pi_1', amount: 4900 }],
  ])('%s: back on Free from that day, and the messages after it change nothing', async (_, type, object) => {
    await buy('pro_annual', '2027-03-10')
    views('2027-03-14', 200_000)
    at('2027-03-15')
    await send(type, object)
    await send(type, object)
    await free('2027-03-15')
    at('2027-03-16')
    await send('customer.subscription.deleted', subscription('pro_annual', '2027-03-10', { status: 'canceled' }))
    await free('2027-03-15')
  })
})

describe('customers from before the new pricing', () => {
  const old = { planTier: 'pro_annual', stripeSubscriptionId: 'sub_1', stripeCustomerId: 'cus_1', createdAt: '2025-01-01', upgradedAt: '2026-06-01T10:00:00' }
  beforeEach(() => {
    Object.assign(user(), old)
    invoice('pro_annual', '2026-06-01', 'paid', undefined, 'subscription_create')
  })

  it('no limit until the day in their notice, then a whole year from it', async () => {
    views('2027-05-20', 9_000_000)
    world.tables.view_accounts.push({ account_id: 'u1', topup_balance: 0, limits_apply_from: '2027-06-01' })
    at('2027-05-31')
    expect(await usage()).toMatchObject({ limit: null, limitFrom: '2027-06-01' })
    at('2027-06-01')
    world.subscription = subscription('pro_annual', '2026-06-01')
    await send('invoice.paid', renewal)
    views('2027-06-01', 12)
    expect(await usage()).toMatchObject({ used: 12, limit: { included: PRO }, resetsOn: '2028-06-01' })
  })

  it('moving up before the notice keeps the time without a limit', async () => {
    views('2027-03-02', 9_000_000)
    await change('business', '2026-06-01', '2027-03-15')
    expect(await usage()).toMatchObject({ plan: 'business', limit: null })
  })

  it('picking Starter brings a limit, but only for views from that day', async () => {
    views('2027-03-02', 9_000_000)
    await change('starter', '2026-06-01', '2027-03-15')
    views('2027-03-16', 40)
    at('2027-03-17')
    const now = await usage()
    expect(now).toMatchObject({ plan: 'starter', used: 40, period: { countFrom: '2027-03-15' }, limit: { status: 'fine' } })
    expect(now.limit!.included).toBeGreaterThanOrEqual(STARTER)
  })

  it('trying Starter for a day costs nobody the time without a limit, or moves the day in their notice', async () => {
    await change('starter', '2026-06-01', '2027-03-15')
    await change('pro_annual', '2026-06-01', '2027-03-16')
    views('2027-03-20', 3_100_000)
    at('2027-03-25')
    expect(await usage()).toMatchObject({ plan: 'pro_annual', limit: null, limitFrom: null })
    // Back on Starter in the same year: the count goes on from the first day, not from zero.
    await change('starter', '2026-06-01', '2027-03-26')
    expect(await usage()).toMatchObject({ used: 3_100_000 })
    await change('pro_annual', '2026-06-01', '2027-03-27')
    world.tables.view_accounts[0].limits_apply_from = '2027-06-01'
    await change('starter', '2026-06-01', '2027-04-15')
    await change('pro_annual', '2026-06-01', '2027-04-16')
    expect(await usage()).toMatchObject({ limit: null, limitFrom: '2027-06-01' })
  })

  it('a start day at Stripe that differs from ours by a day keeps what was used', async () => {
    Object.assign(user(), { upgradedAt: '2027-03-02T00:10:00', planTier: 'starter' })
    views('2027-03-10', 130_000)
    world.tables.view_accounts.push({ account_id: 'u1', topup_balance: 25_000, limits_apply_from: null, year_anchor: null, free_from: null })
    at('2027-03-12')
    await settleAccount(db(), 'u1')
    world.subscription = subscription('starter', '2027-03-01')
    await send('customer.subscription.updated', world.subscription)
    await settleAccount(db(), 'u1')
    expect(world.tables.view_periods).toMatchObject([{ starts_on: '2027-03-01', topup_used: 10_000 }])
    expect(world.tables.view_accounts[0].topup_balance).toBe(15_000)
  })

  it('someone who owns Pro for life has no limit and nothing noted as used', async () => {
    Object.assign(user(), { stripePaymentIntentId: 'pi_life' })
    views('2027-03-02', 9_000_000)
    await change('business', '2026-06-01', '2027-03-15')
    expect(await usage()).toMatchObject({ limit: null, ownsLifetime: true })
    expect(world.tables.view_periods.every((p) => p.topup_used === 0 && !p.ran_out_at)).toBe(true)
  })
})
