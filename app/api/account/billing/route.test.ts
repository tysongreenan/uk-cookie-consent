import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeSupabase } from '@/lib/test-support/fake-supabase'

const world = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, session: null as any, stripe: null as any }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => fakeSupabase(world.tables) }))
vi.mock('next-auth', () => ({ getServerSession: async () => world.session }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('@/lib/stripe-client', () => ({ getStripe: () => world.stripe }))
vi.mock('@/lib/plan-usage', async (original) => ({
  ...(await original<object>()),
  loadUsage: async () => ({ used: 5, paymentDue: true, topups: [{ cents: 500 }], renewsOn: '2027-01-01' }),
}))
import { STEPS } from '@/lib/billing'
import { GET as usage } from '../usage/route'
import { POST as portalPost } from '../../stripe/portal/route'
import { GET, POST } from './route'
import { PORTAL_SITE } from '@/lib/stripe-portal'

const soon = Math.floor(Date.now() / 1000) + 90 * 86_400
const END = new Date(soon * 1000).toISOString().slice(0, 10)
const PRO = { id: 'price_pro', unit_amount: 9900, currency: 'usd', recurring: { interval: 'year', interval_count: 1 } }
const STARTER = { ...PRO, id: 'price_starter', unit_amount: 4900, lookup_key: 'starter_yearly_usd' }
const method = (id: string, last4: string) => ({ id, type: 'card', card: { brand: 'visa', last4, exp_month: 8, exp_year: 2030 } })

let subscription: any
let invoices: any[]
let portal: any
let schedule: any
let bill: any
const post = async (step: unknown) => {
  const response = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ step }) }) as any)
  return { status: response.status, body: await response.json() }
}
const get = async () => {
  const response = await GET()
  return { status: response.status, body: await response.json() }
}
const calls = () => Object.values(world.stripe).flatMap((part: any) => Object.values(part).flatMap((f: any) => (f.mock ? f.mock.calls : Object.values(f).flatMap((g: any) => g.mock.calls))))

beforeEach(() => {
  vi.stubEnv('NEW_PRICING_FROM', '2026-01-01')
  vi.stubEnv('STRIPE_PRICE_ANNUAL', 'price_pro')
  vi.stubEnv('NEXT_PUBLIC_BASE_URL', 'https://site')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  world.session = { user: { id: 'u1' } }
  world.tables = {
    User: [{ id: 'u1', planTier: 'pro_annual', currentTeamId: null, stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1' }, { id: 'boss', name: 'Boss', planTier: 'business', currentTeamId: 't', stripeCustomerId: 'cus_boss', stripeSubscriptionId: 'sub_boss' }],
    Team: [{ id: 't', owner_id: 'boss' }], TeamMember: [{ team_id: 't', user_id: 'u1', role: 'editor' }],
  }
  subscription = {
    id: 'sub_1', status: 'active', schedule: null, metadata: { cancelTo: 'free' }, discounts: [], cancel_at_period_end: false, cancel_at: null, default_payment_method: method('pm_old', '4242'),
    customer: { id: 'cus_1', invoice_settings: { default_payment_method: null } }, items: { data: [{ id: 'si_1', price: PRO, current_period_end: soon }] },
  }
  invoices = [{ id: 'in_1', status: 'paid', billing_reason: 'subscription_create', created: 1_760_000_000, amount_paid: 9900, currency: 'usd', hosted_invoice_url: 'https://in_1', lines: { data: [{ amount: 9900, description: '1 × Pro (at $99.00 / year)', pricing: { price_details: { price: 'price_pro' } } }] } }]
  portal = {
    payment_method_update: { enabled: true }, subscription_cancel: { enabled: true, mode: 'at_period_end' },
    subscription_update: { enabled: true, proration_behavior: 'always_invoice', schedule_at_period_end: { conditions: [] } },
  }
  bill = { currency: 'usd', total: 9900, total_excluding_tax: 9900, amount_due: 9900, lines: { data: [{ amount: 9900, pricing: { price_details: { price: 'price_pro' } } }] } }
  schedule = null
  world.stripe = {
    subscriptions: { retrieve: vi.fn(async () => subscription), update: vi.fn(async () => subscription) },
    subscriptionSchedules: { retrieve: vi.fn(async () => schedule), update: vi.fn(async () => schedule), release: vi.fn(async () => ({})) },
    invoices: { list: vi.fn(async ({ status }: any) => ({ data: invoices.filter((i) => !status || i.status === status), has_more: false })), createPreview: vi.fn(async () => bill) },
    billingPortal: { configurations: { list: vi.fn(async () => ({ data: [{ id: 'bpc_default', is_default: true, metadata: {}, features: portal }] })) }, sessions: { create: vi.fn(async () => ({ url: 'https://portal' })) } },
  }
})
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('who may see and change billing', () => {
  it.each(['admin', 'editor'])('a workspace %s is refused everything, and Stripe is never asked', async (role) => {
    world.tables.User[0].currentTeamId = 't'
    world.tables.TeamMember[0].role = role
    const answers = [await get(), ...(await Promise.all(STEPS.map(post)))]
    for (const { status, body } of answers) {
      expect(status).toBe(403)
      expect(Object.keys(body)).toEqual(['error'])
    }
    expect(calls()).toEqual([])
  })
  it('the owner of a workspace gets their own, inside it too', async () => {
    world.session.user.id = 'boss'
    expect((await get()).status).toBe(200)
    expect(world.stripe.subscriptions.retrieve.mock.calls[0][0]).toBe('sub_boss')
  })
  it('nobody without signing in, and nothing at all with the new pricing off', async () => {
    world.session = null
    for (const answer of [await get(), await post('cancel')]) expect(answer.status).toBe(401)
    vi.stubEnv('NEW_PRICING_FROM', '')
    world.session = { user: { id: 'u1' } }
    for (const answer of [await get(), await post('cancel')]) expect(answer.status).toBe(404)
    expect(calls()).toEqual([])
  })
  it('whose billing it is never comes from the browser', async () => {
    await POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ step: 'cancel', userId: 'boss', customer: 'cus_boss', subscription: 'sub_boss' }) }) as any)
    expect(JSON.stringify(calls())).not.toContain('boss')
  })
  it('the usage page tells an admin nothing about payments', async () => {
    world.tables.User[0].currentTeamId = 't'
    world.tables.TeamMember[0].role = 'admin'
    expect((await (await usage()).json()).usage).toEqual({ used: 5, paymentDue: false, topups: [], renewsOn: null })
    world.session.user.id = 'boss'
    expect((await (await usage()).json()).usage).toMatchObject({ paymentDue: true, topups: [{ cents: 500 }] })
  })
})

describe('what it shows', () => {
  it('the plan, the next charge, the card and the receipts', async () => {
    expect((await get()).body).toEqual({
      plan: {
        offer: { plan: 'pro_annual', period: 'year' }, price: { cents: 9900, currency: 'usd', every: 'year' }, next: { cents: 9900, currency: 'usd', on: END, why: null },
        until: END, card: { brand: 'visa', last4: '4242', month: 8, year: 2030 }, ends: null, then: 'free', waiting: null, discounted: false, owed: null,
      },
      receipts: [{ id: 'in_1', on: '2025-10-09', what: 'Pro', cents: 9900, currency: 'usd', url: 'https://in_1' }],
    })
  })
  it('tax on the next charge, not in the price', async () => {
    Object.assign(bill, { total: 11187, amount_due: 11187 })
    expect((await get()).body.plan).toMatchObject({ price: { cents: 9900 }, next: { cents: 11187, why: 'tax' } })
  })
  it('a payment that failed, in place of the next charge', async () => {
    invoices.unshift({ ...invoices[0], id: 'in_2', status: 'open', billing_reason: 'subscription_cycle', amount_remaining: 9900, hosted_invoice_url: 'https://in_2' })
    subscription.status = 'past_due'
    const { plan, receipts } = (await get()).body
    expect(plan).toMatchObject({ next: null, owed: { cents: 9900, url: 'https://in_2', change: false } })
    expect(receipts).toHaveLength(1)
  })
  it('the day a cancelled plan ends', async () => {
    subscription.cancel_at_period_end = true
    expect((await get()).body.plan).toMatchObject({ ends: END, next: null })
  })
  it('a move that waits', async () => {
    subscription.schedule = 'sched_1'
    schedule = { phases: [{ start_date: soon - 1e7, items: [{ price: PRO }] }, { start_date: soon, items: [{ price: STARTER }] }] }
    bill.lines.data[0].pricing.price_details.price = STARTER.id
    bill.total = bill.total_excluding_tax = bill.amount_due = 4900
    expect((await get()).body.plan).toMatchObject({ price: { cents: 9900 }, next: { cents: 4900 }, waiting: { on: END } })
    expect(world.stripe.invoices.createPreview).toHaveBeenCalledWith({ schedule: 'sched_1' })
  })
  it('receipts and no plan for someone back on Free, even with a subscription left running', async () => {
    world.tables.User[0].planTier = 'free'
    const { plan, receipts } = (await get()).body
    expect(plan).toBeNull()
    expect(receipts).toHaveLength(1)
  })
  it('nothing for someone who never paid, without asking Stripe', async () => {
    Object.assign(world.tables.User[0], { planTier: 'free', stripeCustomerId: null, stripeSubscriptionId: null })
    expect((await get()).body).toEqual({ plan: null, receipts: [] })
    expect(calls()).toEqual([])
  })
})

describe('the steps', () => {
  const opened = () => world.stripe.billingPortal.sessions.create.mock.calls[0][0]
  it('card and cancel open exactly that step and come back to Billing', async () => {
    expect((await post('card')).body).toEqual({ url: 'https://portal' })
    expect(opened()).toMatchObject({ configuration: 'bpc_default', customer: 'cus_1', return_url: 'https://site/dashboard/billing', flow_data: { type: 'payment_method_update', after_completion: { redirect: { return_url: 'https://site/dashboard/billing?done=card' } } } })
    world.stripe.billingPortal.sessions.create.mockClear()
    await post('cancel')
    expect(opened()).toMatchObject({ customer: 'cus_1', flow_data: { type: 'subscription_cancel', subscription_cancel: { subscription: 'sub_1' } } })
  })
  it('do not open while Stripe is set to do something else than we say', async () => {
    portal.subscription_cancel.mode = 'immediately'
    portal.payment_method_update.enabled = false
    expect((await post('cancel')).status).toBe(502)
    expect((await post('card')).status).toBe(502)
    expect(world.stripe.billingPortal.sessions.create).not.toHaveBeenCalled()
  })
  it('open with our own settings when Stripe has them, whatever the default ones allow', async () => {
    const ours = { id: 'bpc_ours', is_default: false, metadata: { site: PORTAL_SITE }, features: structuredClone(portal) }
    const byDefault = { id: 'bpc_default', is_default: true, metadata: {}, features: { ...portal, payment_method_update: { enabled: false } } }
    world.stripe.billingPortal.configurations.list.mockResolvedValue({ data: [byDefault, ours] })
    expect((await post('card')).status).toBe(200)
    expect(opened()).toMatchObject({ configuration: 'bpc_ours' })
    // And refused by ours, also when the default ones would allow it.
    ours.features.subscription_cancel.enabled = false
    expect((await post('cancel')).status).toBe(502)
    // Turned off in Stripe is not in use: only active settings are asked for.
    expect(world.stripe.billingPortal.configurations.list).toHaveBeenCalledWith(expect.objectContaining({ active: true }))
  })
  it('a new card is used for the plan, and for a move that waits', async () => {
    subscription.customer.invoice_settings.default_payment_method = method('pm_new', '5556')
    subscription.schedule = 'sched_1'
    schedule = { phases: [{ start_date: 0, end_date: soon, default_payment_method: null, items: [] }] }
    expect((await post('card-used')).body).toEqual({ done: true })
    expect(world.stripe.subscriptions.update).toHaveBeenCalledWith('sub_1', { default_payment_method: 'pm_new' })
    expect(world.stripe.subscriptionSchedules.update).toHaveBeenCalledWith('sched_1', { default_settings: { default_payment_method: 'pm_new' } })
  })
  it('says it did not work when a waiting move would go back to the old card', async () => {
    subscription.customer.invoice_settings.default_payment_method = method('pm_new', '5556')
    subscription.schedule = 'sched_1'
    schedule = { phases: [{ start_date: soon, end_date: soon * 2, default_payment_method: 'pm_old', items: [] }] }
    expect((await post('card-used')).status).toBe(502)
  })
  it('does not cancel while a bill is open, because Stripe would go on charging it', async () => {
    invoices.unshift({ ...invoices[0], id: 'in_2', status: 'open', billing_reason: 'subscription_cycle', amount_remaining: 9900 })
    expect((await post('cancel')).status).toBe(409)
    expect(world.stripe.billingPortal.sessions.create).not.toHaveBeenCalled()
  })
  it('a move that was already made does not stand in the way of cancelling', async () => {
    subscription.schedule = 'sched_1'
    schedule = { phases: [{ start_date: soon - 2e7, items: [{ price: PRO }] }, { start_date: soon - 1e7, items: [{ price: STARTER }] }] }
    expect((await get()).body.plan.waiting).toBeNull()
    expect((await post('cancel')).body).toEqual({ url: 'https://portal' })
    expect(world.stripe.subscriptionSchedules.release).toHaveBeenCalledWith('sched_1')
  })
  it('the old way into the whole portal leads to Billing', async () => {
    expect(await (await portalPost(new Request('http://x', { method: 'POST' }) as any)).json()).toEqual({ url: 'https://site/dashboard/billing' })
    expect(calls()).toEqual([])
  })
  it('keep undoes the end, however it was set', async () => {
    subscription.cancel_at_period_end = true
    await post('keep')
    expect(world.stripe.subscriptions.update).toHaveBeenLastCalledWith('sub_1', { cancel_at_period_end: false })
    Object.assign(subscription, { cancel_at_period_end: false, cancel_at: soon })
    await post('keep')
    expect(world.stripe.subscriptions.update).toHaveBeenLastCalledWith('sub_1', { cancel_at: '' })
  })
  it('stay calls off the move and leaves the plan alone', async () => {
    subscription.schedule = 'sched_1'
    await post('stay')
    expect(world.stripe.subscriptionSchedules.release).toHaveBeenCalledWith('sched_1')
    expect(world.stripe.subscriptions.update).not.toHaveBeenCalled()
  })
  it('refuses to cancel twice, while a move waits, without a plan, and steps it does not know', async () => {
    subscription.schedule = 'sched_1'
    schedule = { phases: [{ start_date: soon, items: [{ price: STARTER }] }] }
    expect((await post('cancel')).status).toBe(409)
    Object.assign(subscription, { schedule: null, cancel_at_period_end: true })
    expect((await post('cancel')).status).toBe(409)
    subscription.status = 'canceled'
    expect((await post('card')).status).toBe(409)
    expect((await post('refund')).status).toBe(400)
    expect(world.stripe.billingPortal.sessions.create).not.toHaveBeenCalled()
  })
  it('say it calmly when Stripe can not be reached', async () => {
    world.stripe.subscriptions.retrieve.mockRejectedValue(new Error('no secret detail'))
    expect(await get()).toEqual({ status: 502, body: { error: "We couldn't reach Stripe." } })
    const { status, body } = await post('cancel')
    expect(status).toBe(502)
    expect(body.error).not.toContain('secret')
  })
})
