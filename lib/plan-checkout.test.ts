import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LOYALTY_YEARLY_USD, PLAN_SETTINGS, TOPUP_USD } from './plan-settings'
import { MAX_TOPUPS } from './usage-math'
import { openCheckout, readPurchase, type Purchase } from './plan-checkout'
import { MONTHLY_PRICE_KEYS, PRICE_KEYS, TOPUP_PRICE_KEY, offerOfPrice } from './stripe-plans'
import { fakeSupabase } from './test-support/fake-supabase'

const yearly = (id: string, usd: number, plan: string) => ({ id, active: true, currency: 'usd', unit_amount: usd * 100, recurring: { interval: 'year', interval_count: 1 }, metadata: { plan } })
let prices: Record<string, any>
let subscription: any
let coupon: any
let invoices: any[]
let portalUpdates: any
let ownPortal: any[]
let schedule: any
let released: string[]
let opened: { checkout: any[]; portal: any[] }
const stripe: any = {
  prices: {
    list: async ({ lookup_keys: [key] }: any) => ({ data: prices[key] ? [prices[key]] : [] }),
    retrieve: async (id: string) => prices[id],
  },
  invoices: { list: async () => ({ data: invoices }) },
  coupons: { retrieve: async () => coupon },
  subscriptions: { retrieve: async () => subscription },
  subscriptionSchedules: { retrieve: async () => schedule, release: async (id: string) => released.push(id) },
  checkout: { sessions: { create: async (p: any) => (opened.checkout.push(p), { url: 'https://pay' }) } },
  billingPortal: { configurations: { list: async () => ({ data: [{ id: 'bpc_1', is_default: true, features: { subscription_update: portalUpdates } }, ...ownPortal] }) }, sessions: { create: async (p: any) => (opened.portal.push(p), { url: 'https://portal' }) } },
}
beforeEach(() => {
  vi.stubEnv('STRIPE_PRICE_ANNUAL', 'price_pro')
  vi.stubEnv('STRIPE_COUPON_LOYALTY', 'loyal')
  vi.stubEnv('NEW_PRICING_FROM', '2026-01-01')
  prices = {
    [PRICE_KEYS.starter!]: yearly('price_starter', PLAN_SETTINGS.starter.yearlyUsd, 'starter'),
    price_pro: yearly('price_pro', PLAN_SETTINGS.pro_annual.yearlyUsd, ''),
    [PRICE_KEYS.business!]: yearly('price_business', PLAN_SETTINGS.business.yearlyUsd, 'business'),
    [PRICE_KEYS.business_max!]: yearly('price_max', PLAN_SETTINGS.business_max.yearlyUsd, 'business_max'),
    [TOPUP_PRICE_KEY]: { id: 'price_topup', active: true, currency: 'usd', unit_amount: TOPUP_USD * 100, recurring: null, metadata: {} },
  }
  coupon = { valid: true, amount_off: (PLAN_SETTINGS.pro_annual.yearlyUsd - LOYALTY_YEARLY_USD) * 100, percent_off: null, currency: 'usd', duration: 'forever' }
  subscription = { status: 'active', cancel_at_period_end: false, cancel_at: null, items: { data: [{ id: 'si_1' }] } }
  opened = { checkout: [], portal: [] }
  ownPortal = []
  invoices = []
  released = []
  portalUpdates = { enabled: true, proration_behavior: 'always_invoice', schedule_at_period_end: { conditions: [{ type: 'decreasing_item_amount' }, { type: 'shortening_interval' }] } }
})
afterEach(() => vi.unstubAllEnvs())

const buy = (purchase: Purchase, user: Record<string, any> = {}, team: Record<string, any[]> = {}) =>
  openCheckout({
    supabase: fakeSupabase({ User: [{ id: 'u1', planTier: 'free', createdAt: '2026-02-01', upgradedAt: '2026-02-01', currentTeamId: null, stripeCustomerId: null, stripeSubscriptionId: null, ...user }], ...team }) as any,
    stripe, userId: 'u1', email: 'u1@example.com', purchase, baseUrl: 'https://site',
  })
const subscribed = (planTier: string) => ({ planTier, stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1' })

it('reads only what is for sale', () => {
  expect(readPurchase({ plan: 'business_max' })).toEqual({ plan: 'business_max', period: 'year' })
  expect(readPurchase({ topups: 2 })).toEqual({ topups: 2 })
  expect(readPurchase({ userId: 'u1', billingCycle: 'annual' })).toEqual({ plan: 'pro_annual', period: 'year' })
  for (const bad of [null, {}, { plan: 'free' }, { plan: 'pro_lifetime' }, { billingCycle: 'one_time' }, { topups: 0 }, { topups: 1.5 }, { topups: -3 }, { topups: '2' }, { topups: MAX_TOPUPS + 1 }]) {
    expect(readPurchase(bad)).toBeNull()
  }
})

describe('a plan', () => {
  it.each([['starter', 'price_starter'], ['pro_annual', 'price_pro'], ['business', 'price_business'], ['business_max', 'price_max']] as const)('%s opens checkout with its own price', async (plan, price) => {
    expect(await buy({ plan })).toEqual({ url: 'https://pay' })
    const [session] = opened.checkout
    expect(session).toMatchObject({ mode: 'subscription', line_items: [{ price, quantity: 1 }], metadata: { planTier: plan }, subscription_data: { metadata: { cancelTo: 'free' } } })
  })

  it('is not sold when Stripe would charge something else than the site shows', async () => {
    for (const wrong of [{ unit_amount: 4800 }, { currency: 'cad' }, { active: false }, { recurring: { interval: 'month', interval_count: 1 } }]) {
      prices[PRICE_KEYS.starter!] = { ...yearly('price_starter', PLAN_SETTINGS.starter.yearlyUsd, 'starter'), ...wrong }
      await expect(buy({ plan: 'starter' })).rejects.toThrow('Not selling')
    }
    delete prices[PRICE_KEYS.starter!]
    await expect(buy({ plan: 'starter' })).rejects.toThrow()
    expect(opened.checkout).toEqual([])
  })

  it('lifetime customers get their price, go back to lifetime later, and are not sold Starter', async () => {
    await buy({ plan: 'pro_annual' }, { planTier: 'pro_lifetime' })
    expect(opened.checkout[0]).toMatchObject({ discounts: [{ coupon: 'loyal' }], subscription_data: { metadata: { cancelTo: 'pro_lifetime' } } })
    expect(opened.checkout[0]).not.toHaveProperty('allow_promotion_codes')
    expect(await buy({ plan: 'starter' }, { planTier: 'pro_lifetime' })).toHaveProperty('error')
    vi.stubEnv('STRIPE_COUPON_LOYALTY', '')
    await expect(buy({ plan: 'pro_annual' }, { planTier: 'pro_lifetime' })).rejects.toThrow('Not selling')
  })

  it('moves open with our own portal settings when Stripe has them, also when the shared default ones allow no moves', async () => {
    ownPortal = [{ id: 'bpc_ours', is_default: false, metadata: { site: 'cookie-banner' }, features: { subscription_update: portalUpdates } }]
    portalUpdates = { enabled: false }
    expect(await buy({ plan: 'business' }, subscribed('starter'))).toEqual({ url: 'https://portal' })
    expect(opened.portal[0]).toMatchObject({ configuration: 'bpc_ours' })
  })

  it('moving up goes through the portal, on the plan they already pay for', async () => {
    expect(await buy({ plan: 'business' }, subscribed('starter'))).toEqual({ url: 'https://portal' })
    expect(opened.checkout).toEqual([])
    expect(opened.portal[0]).toMatchObject({ configuration: 'bpc_1', customer: 'cus_1', flow_data: { subscription_update_confirm: { subscription: 'sub_1', items: [{ id: 'si_1', price: 'price_business' }] } } })
  })

  it('a plan they picked before and have not paid for opens that bill, not a second one', async () => {
    const bill = (price: string, status: string) => ({ status, billing_reason: 'subscription_update', hosted_invoice_url: 'https://bill', attempted: true, lines: { data: [{ amount: 100, pricing: { price_details: { price } } }] } })
    subscription.status = 'past_due'
    const year = { ...bill('price_starter', 'paid'), billing_reason: 'subscription_create' }
    invoices = [bill('price_business', 'open'), year]
    expect(await buy({ plan: 'business' }, subscribed('starter'))).toEqual({ url: 'https://bill' })
    expect(await buy({ plan: 'pro_annual' }, subscribed('starter'))).toHaveProperty('error')
    subscription.status = 'active'
    // Went back to Starter without paying: the old bill comes first.
    invoices = [bill('price_starter', 'paid'), bill('price_business', 'open'), year]
    expect(await buy({ plan: 'business' }, subscribed('starter'))).toHaveProperty('error')
    expect(opened.portal).toEqual([])
    invoices = [bill('price_business', 'paid'), year]
    expect(await buy({ plan: 'business' }, subscribed('starter'))).toEqual({ url: 'https://portal' })
  })

  it('moving up is not sold while Stripe would not bill it right away', async () => {
    portalUpdates.proration_behavior = 'create_prorations'
    await expect(buy({ plan: 'business' }, subscribed('starter'))).rejects.toThrow('Not opening it')
    expect(opened.portal).toEqual([])
  })

  it('never opens a second subscription', async () => {
    expect(await buy({ plan: 'pro_annual' }, subscribed('pro_annual'))).toHaveProperty('error')
    expect(await buy({ plan: 'business' }, { planTier: 'pro_annual' })).toHaveProperty('error')
    expect(await buy({ plan: 'starter' }, { stripeSubscriptionId: 'sub_1' })).toHaveProperty('error')
    subscription.cancel_at_period_end = true
    expect(await buy({ plan: 'business' }, subscribed('starter'))).toHaveProperty('error')
    subscription = { ...subscription, cancel_at_period_end: false, status: 'past_due' }
    expect(await buy({ plan: 'business' }, subscribed('starter'))).toHaveProperty('error')
    expect(opened).toEqual({ checkout: [], portal: [] })
    subscription.status = 'canceled'
    expect(await buy({ plan: 'starter' }, { stripeSubscriptionId: 'sub_1' })).toHaveProperty('url')
  })
})

describe('backing out of the payment page', () => {
  it('shows the same plan and period again, where they came from', async () => {
    prices[MONTHLY_PRICE_KEYS.pro_annual!] = { ...yearly('price_pro_month', PLAN_SETTINGS.pro_annual.monthlyUsd, 'pro_annual'), recurring: { interval: 'month', interval_count: 1 } }
    await buy({ plan: 'pro_annual', period: 'month' })
    await buy({ plan: 'business_max', period: 'year', from: 'pricing' })
    expect(opened.checkout.map((s) => s.cancel_url)).toEqual(['https://site/upgrade?plan=pro_annual&period=month&back=1', 'https://site/pricing?buy=business_max&period=year&back=1'])
    await buy({ plan: 'business', period: 'year' }, subscribed('starter'))
    expect(opened.portal[0].return_url).toBe('https://site/upgrade?plan=business&period=year&back=1')
  })

  it('takes no address from the browser', () => {
    expect(readPurchase({ plan: 'starter', from: 'pricing' })).toEqual({ plan: 'starter', period: 'year', from: 'pricing' })
    expect(readPurchase({ plan: 'starter', period: 'month', from: 'https://evil.example' })).toEqual({ plan: 'starter', period: 'month' })
  })
})

describe('a top-up', () => {
  it.each(['free', 'starter', 'pro_annual', 'business', 'business_max'] as const)('on %s buys the views of that plan', async (planTier) => {
    await buy({ topups: 3 }, { planTier })
    const metadata = { kind: 'topup', userId: 'u1', views: String(PLAN_SETTINGS[planTier].topupViews * 3) }
    expect(opened.checkout[0]).toMatchObject({ mode: 'payment', line_items: [{ price: 'price_topup', quantity: 3 }], metadata, payment_intent_data: { metadata } })
  })

  it('is not sold to someone without a limit', async () => {
    expect(await buy({ topups: 1 }, { planTier: 'pro_lifetime' })).toHaveProperty('error')
    expect(opened.checkout).toEqual([])
  })
})

it('a plan and a top-up are both charged in the US dollars our page shows, wherever the buyer is', async () => {
  await buy({ plan: 'starter', period: 'year' })
  await buy({ topups: 1 })
  expect(opened.checkout.map((session) => session.adaptive_pricing)).toEqual([{ enabled: false }, { enabled: false }])
})

it('only the owner of a workspace can buy for it', async () => {
  const team = { Team: [{ id: 't', owner_id: 'boss' }], TeamMember: [{ team_id: 't', user_id: 'u1', role: 'admin' }] }
  expect(await buy({ topups: 1 }, { currentTeamId: 't' }, team)).toMatchObject({ status: 403 })
  expect(await buy({ plan: 'starter' }, { currentTeamId: 't' }, team)).toMatchObject({ status: 403 })
})

it('a lifetime owner whose refunded yearly plan still runs is not sold a second one', async () => {
  const owner = { planTier: 'pro_lifetime', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1' }
  expect(await buy({ plan: 'pro_annual' }, owner)).toMatchObject({ status: 400 })
  expect(opened.checkout).toEqual([])
  subscription = { ...subscription, status: 'canceled' }
  expect(await buy({ plan: 'pro_annual' }, owner)).toEqual({ url: 'https://pay' })
})

it.each([{ duration: 'once' }, { duration: 'repeating' }, { currency: 'cad' }, { valid: false }, { amount_off: 100 }])('the yearly offer is not sold with a coupon that breaks its promise: %o', async (wrong) => {
  coupon = { ...coupon, ...wrong }
  await expect(buy({ plan: 'pro_annual' }, { planTier: 'pro_lifetime' })).rejects.toThrow('Not selling')
})

it('no top-ups for an account that has no limit yet', async () => {
  vi.stubEnv('NEW_PRICING_FROM', '2026-06-01')
  const old = { createdAt: '2026-01-01' }
  expect(await buy({ topups: 1 }, old)).toMatchObject({ status: 400 })
  expect(await buy({ topups: 1 }, old, { view_accounts: [{ account_id: 'u1', limits_apply_from: '2026-07-01' }] })).toEqual({ url: 'https://pay' })
  expect(await buy({ topups: 1 }, { ...subscribed('pro_annual'), upgradedAt: '2026-07-01', stripePaymentIntentId: 'pi_lifetime' })).toMatchObject({ status: 400 })
})

describe('paying by the month', () => {
  const MONTHLY = ['starter', 'pro_annual', 'business', 'business_max'] as const
  const monthly = (plan: (typeof MONTHLY)[number]) => ({ ...yearly(`price_${plan}_m`, PLAN_SETTINGS[plan].monthlyUsd, ''), lookup_key: MONTHLY_PRICE_KEYS[plan], recurring: { interval: 'month', interval_count: 1 } })
  const byMonth = (planTier: string) => ({ ...subscribed(planTier), billingCycle: 'monthly' })
  beforeEach(() => { for (const plan of MONTHLY) prices[MONTHLY_PRICE_KEYS[plan]!] = monthly(plan) })

  it('an old page, or one that says nothing, means yearly; a word we do not know sells nothing', () => {
    expect(readPurchase({ plan: 'starter', period: 'month' })).toEqual({ plan: 'starter', period: 'month' })
    for (const period of [undefined, 'year', 'annual']) expect(readPurchase({ plan: 'starter', period })).toEqual({ plan: 'starter', period: 'year' })
    for (const period of ['week', 'MONTH', 1, null]) expect(readPurchase({ plan: 'starter', period })).toBeNull()
  })

  it.each(MONTHLY)('%s opens checkout with its monthly price', async (plan) => {
    expect(await buy({ plan, period: 'month' })).toEqual({ url: 'https://pay' })
    expect(opened.checkout[0]).toMatchObject({
      line_items: [{ price: `price_${plan}_m` }], metadata: { planTier: plan, billingCycle: 'monthly' }, subscription_data: { metadata: { billingCycle: 'monthly' }, billing_mode: { type: 'classic' } },
    })
  })

  it('is not sold when Stripe has another amount or another interval, or no such price', async () => {
    for (const wrong of [{ unit_amount: 1300 }, { currency: 'cad' }, { active: false }, { recurring: { interval: 'year', interval_count: 1 } }, { recurring: { interval: 'month', interval_count: 3 } }, { recurring: null }]) {
      prices[MONTHLY_PRICE_KEYS.pro_annual!] = { ...monthly('pro_annual'), ...wrong }
      await expect(buy({ plan: 'pro_annual', period: 'month' })).rejects.toThrow('Not selling')
    }
    delete prices[MONTHLY_PRICE_KEYS.pro_annual!]
    await expect(buy({ plan: 'pro_annual', period: 'month' })).rejects.toThrow()
    expect(opened.checkout).toEqual([])
  })

  it('the lifetime price is a yearly one', async () => {
    expect(await buy({ plan: 'pro_annual', period: 'month' }, { planTier: 'pro_lifetime' })).toMatchObject({ status: 400 })
    expect(opened.checkout).toEqual([])
    await buy({ plan: 'business', period: 'month' }, { planTier: 'pro_lifetime' })
    expect(opened.checkout[0]).not.toHaveProperty('discounts')
  })

  it('a bigger plan by the month, or the same or a bigger one by the year, goes through the portal', async () => {
    for (const [wants, id, back] of [
      [{ plan: 'business', period: 'month' }, 'price_business_m', '?plan=business&period=month'],
      [{ plan: 'starter', period: 'year' }, 'price_starter', '?plan=starter'],
      [{ plan: 'business' }, 'price_business', '?plan=business'],
    ] as const) {
      opened.portal = []
      expect(await buy(wants, byMonth('starter'))).toEqual({ url: 'https://portal' })
      expect(opened.portal[0].flow_data).toMatchObject({ subscription_update_confirm: { items: [{ price: id }] }, after_completion: { redirect: { return_url: `https://site/upgrade/success${back}` } } })
    }
    expect(opened.checkout).toEqual([])
  })

  it('a smaller plan, or paying by the month, goes through the portal and comes back to Billing', async () => {
    for (const [wants, user, id] of [
      [{ plan: 'starter' }, subscribed('pro_annual'), 'price_starter'],
      [{ plan: 'starter', period: 'month' }, byMonth('pro_annual'), 'price_starter_m'],
      [{ plan: 'starter', period: 'month' }, subscribed('starter'), 'price_starter_m'],
    ] as const) {
      opened.portal = []
      expect(await buy(wants, user)).toEqual({ url: 'https://portal' })
      expect(opened.portal[0]).toMatchObject({
        return_url: 'https://site/upgrade',
        flow_data: { subscription_update_confirm: { items: [{ price: id }] }, after_completion: { redirect: { return_url: 'https://site/dashboard/billing?done=change' } } },
      })
    }
    expect(opened.checkout).toEqual([])
  })

  it('a move that has to wait is not opened while Stripe would do it at once', async () => {
    portalUpdates.schedule_at_period_end.conditions = [{ type: 'shortening_interval' }]
    await expect(buy({ plan: 'starter' }, subscribed('pro_annual'))).rejects.toThrow('Not opening it')
    portalUpdates.schedule_at_period_end.conditions = [{ type: 'decreasing_item_amount' }]
    await expect(buy({ plan: 'starter', period: 'month' }, subscribed('starter'))).rejects.toThrow('Not opening it')
    expect(opened.portal).toEqual([])
  })

  it('a discounted year never turns into a discounted month', async () => {
    subscription.discounts = ['di_1']
    expect(await buy({ plan: 'business', period: 'month' }, subscribed('business'))).toMatchObject({ error: expect.stringContaining('discount') })
    expect(opened.portal).toEqual([])
  })

  it('a move that was already made does not block the next one', async () => {
    subscription.schedule = 'sub_sched_1'
    schedule = { phases: [{ start_date: Date.now() / 1000 - 9e5 }] }
    expect(await buy({ plan: 'business' }, subscribed('starter'))).toEqual({ url: 'https://portal' })
    expect(released).toEqual(['sub_sched_1'])
  })

  it('no two changes at once, nothing they already have, and nothing while a change waits', async () => {
    expect(await buy({ plan: 'business', period: 'month' }, subscribed('starter'))).toHaveProperty('error')
    expect(await buy({ plan: 'starter' }, byMonth('pro_annual'))).toHaveProperty('error')
    expect(await buy({ plan: 'starter', period: 'month' }, byMonth('starter'))).toHaveProperty('error')
    subscription.schedule = 'sub_sched_1'
    schedule = { phases: [{ start_date: Date.now() / 1000 + 9e5 }] }
    expect(await buy({ plan: 'starter' }, subscribed('pro_annual'))).toHaveProperty('error')
    expect(await buy({ plan: 'business' }, subscribed('starter'))).toHaveProperty('error')
    expect(opened).toEqual({ checkout: [], portal: [] })
  })

  it('a year they picked before and have not paid for opens that bill, not a second one', async () => {
    invoices = [{ status: 'open', billing_reason: 'subscription_update', hosted_invoice_url: 'https://bill', attempted: true, lines: { data: [{ amount: 4900, pricing: { price_details: { price: 'price_starter' } } }] } }]
    expect(await buy({ plan: 'starter' }, byMonth('starter'))).toEqual({ url: 'https://bill' })
    expect(await buy({ plan: 'business', period: 'month' }, byMonth('starter'))).toHaveProperty('error')
  })

  it('a price says its plan and its period, whatever it costs', () => {
    for (const plan of MONTHLY) expect(offerOfPrice(monthly(plan) as any)).toEqual({ plan, period: 'month' })
    expect(offerOfPrice(prices.price_pro)).toEqual({ plan: 'pro_annual', period: 'year' })
    expect(offerOfPrice({ ...monthly('starter'), unit_amount: 32500, metadata: { plan: 'starter' } } as any)).toEqual({ plan: 'starter', period: 'month' })
    expect(offerOfPrice({ ...monthly('starter'), recurring: { interval: 'week', interval_count: 1 } } as any)).toBeNull()
    expect(offerOfPrice({ ...monthly('starter'), recurring: { interval: 'month', interval_count: 3 } } as any)).toBeNull()
    expect(offerOfPrice({ ...monthly('starter'), lookup_key: 'something_else' } as any)).toBeNull()
  })
})
