import { describe, expect, it } from 'vitest'
import type { Billing } from './billing'
import { cancelWords, cardExpiry, cardName, doneLine, isBehind, kindOf, nextLine, priceLine, problemOf, switchFor, viewsLine, yearSaves } from './billing-copy'
import { priceOf } from './plan-settings'
import type { UsageSummary } from './plan-usage'

type Plan = NonNullable<Billing['plan']>
const usage = (rest: Partial<UsageSummary> = {}): UsageSummary => ({
  planTier: 'pro_annual', plan: 'pro_annual', billing: 'year', renewsOn: null, ownsLifetime: false, used: 5_000, about: false, resetsOn: '2027-09-30', limitFrom: null,
  period: { kind: 'year', paid: true, start: '2026-09-30', end: '2027-09-30', countFrom: '2026-09-30' }, usedThisMonth: 900, partYear: false, fix: null, ends: null, paymentDue: false,
  monthlyPace: 900, banners: [], deletedBannerViews: 0, months: [], topups: [], limit: null, ...rest,
})
const plan = (rest: Partial<Plan> = {}): Plan => ({
  offer: { plan: 'pro_annual', period: 'year' }, price: { cents: 9900, currency: 'usd', every: 'year' }, next: { cents: 9900, currency: 'usd', on: '2027-09-30', why: null }, until: '2027-09-30',
  card: { brand: 'visa', last4: '4242', month: 8, year: 2028 }, ends: null, then: 'free', waiting: null, discounted: false, owed: null, ...rest,
})
const bill = (change = false) => ({ cents: 1250, currency: 'usd', url: 'https://bill', on: '2027-01-02', change })
const all = (value: unknown) => JSON.stringify(value)

it('knows where a plan comes from', () => {
  const none: Billing = { plan: null, receipts: [] }
  expect(kindOf(usage({ planTier: 'free', plan: 'free' }), none)).toBe('free')
  expect(kindOf(usage({ planTier: 'pro_lifetime', plan: null }), none)).toBe('lifetime')
  expect(kindOf(usage({ planTier: 'enterprise', plan: null }), none)).toBe('by hand')
  expect(kindOf(usage(), none)).toBe('by hand')
  expect(kindOf(usage(), { ...none, plan: plan() })).toBe('billed')
  expect(kindOf(usage(), null)).toBe('unknown')
})

describe('the price and the next charge', () => {
  it('are what Stripe says, and the settings when it can not be reached', () => {
    expect(priceLine(usage(), plan({ price: { cents: 4900, currency: 'usd', every: 'year' } }))).toBe('$49 USD a year')
    expect(priceLine(usage(), null)).toContain(`$${priceOf('pro_annual')}`)
    expect(priceLine(usage({ planTier: 'enterprise', plan: null, billing: null }), null)).toBeNull()
  })
  it('say why the charge is not the price', () => {
    expect(nextLine(plan())).toBe('$99 on September 30, 2027')
    expect(nextLine(plan({ next: { cents: 11187, currency: 'usd', on: '2027-09-30', why: 'tax' } }))).toBe('$111.87 on September 30, 2027, with tax')
    expect(nextLine(plan({ next: { cents: 500, currency: 'usd', on: '2027-09-30', why: 'credit' } }))).toContain('less your credit')
    expect(nextLine(plan({ next: null }))).toBeNull()
  })
})

it('names the card, and says when it has expired only after its last month', () => {
  const card = plan().card!
  expect(cardName(card)).toBe('Visa ending in 4242')
  expect(cardName({ ...card, brand: 'amex' })).toBe('American Express ending in 4242')
  expect(cardName({ brand: 'link', last4: null, month: 0, year: 0 })).toBe('Link')
  expect(cardExpiry({ brand: 'link', last4: null, month: 0, year: 0 })).toBeNull()
  expect(cardExpiry(card, new Date('2028-08-31T20:00:00Z'))).toEqual({ text: 'Expires 08/2028', expired: false })
  expect(cardExpiry(card, new Date('2028-09-01T00:00:00Z'))).toEqual({ text: 'Expired 08/2028', expired: true })
})

describe('the one thing at the top', () => {
  it('is nothing when all is well', () => expect(problemOf(usage(), plan())).toBeNull())
  it('puts money that is owed before everything else', () => {
    expect(problemOf(usage(), plan({ owed: bill(), ends: '2027-09-30' }))).toMatchObject({ tone: 'urgent', title: "Your $12.50 payment didn't go through", action: { kind: 'pay', url: 'https://bill', label: 'Pay $12.50' } })
  })
  it('says which plan they have until a move is paid', () => {
    const problem = problemOf(usage({ planTier: 'starter', plan: 'starter' }), plan({ owed: bill(true) }))!
    expect(problem.title).toBe("Moving to Pro isn't paid yet")
    expect(problem.body).toContain('you stay on Starter')
  })
  it('offers to keep a plan that ends, and names what comes after', () => {
    const problem = problemOf(usage(), plan({ ends: '2027-09-30' }))!
    expect(problem).toMatchObject({ title: 'Your plan ends on September 30, 2027', action: { kind: 'keep' } })
    expect(problem.body).toContain('Free, with 1,000 views a month')
    expect(problemOf(usage({ ownsLifetime: true }), plan({ ends: '2027-09-30', then: 'pro_lifetime' }))!.body).toContain('you keep Pro, with no view limit')
  })
  it('offers to call off a move that waits', () => {
    expect(problemOf(usage(), plan({ waiting: { offer: { plan: 'starter', period: 'year' }, on: '2027-09-30' } }))).toMatchObject({ title: 'You move to Starter on September 30, 2027', action: { kind: 'stay', label: 'Stay on Pro' } })
    expect(problemOf(usage(), plan({ waiting: { offer: { plan: 'pro_annual', period: 'month' }, on: '2027-09-30' } }))).toMatchObject({ title: 'You pay by the month from September 30, 2027', action: { label: 'Keep paying by the year' } })
  })
  it('still says it without Stripe, with no button that could not work', () => {
    expect(problemOf(usage({ paymentDue: true }), null)).toMatchObject({ tone: 'urgent', action: null })
    expect(problemOf(usage({ ends: { on: '2027-09-30', then: 'free' } }), null)).toMatchObject({ title: 'Your plan ends on September 30, 2027', action: null })
  })
})

describe('the other way of paying', () => {
  it('shows what a year saves, from the settings', () => {
    const answer = switchFor(usage({ billing: 'month' }), plan({ offer: { plan: 'pro_annual', period: 'month' } }))!
    expect(yearSaves('pro_annual')).toBe(priceOf('pro_annual', 'month') * 12 - priceOf('pro_annual', 'year'))
    expect(answer).toMatchObject({ offer: { period: 'year' }, why: expect.stringContaining(`saves $${yearSaves('pro_annual')}`) })
  })
  it('to monthly waits for the end of the paid year', () => {
    expect(switchFor(usage(), plan())).toMatchObject({ offer: { period: 'month' }, why: expect.stringContaining('from September 30, 2027') })
  })
  it('is not offered while something else is going on, or on the lifetime price', () => {
    for (const p of [null, plan({ ends: '2027-09-30' }), plan({ owed: bill() }), plan({ waiting: { offer: null, on: '2027-09-30' } }), plan({ offer: null }), plan({ discounted: true }), plan({ offer: { plan: 'business', period: 'year' } })]) expect(switchFor(usage(), p)).toBeNull()
    expect(switchFor(usage({ ownsLifetime: true }), plan())).toBeNull()
  })
})

it('asks before cancelling with the last day', () => {
  expect(cancelWords(usage(), plan()).body).toContain('You keep it until September 30, 2027')
})

describe('after a step', () => {
  it('says it was done only when Stripe agrees', () => {
    expect(doneLine('card', usage(), plan())).toContain('Visa ending in 4242')
    expect(doneLine('cancel', usage(), plan())).toBeNull()
    expect(doneLine('cancel', usage(), plan({ ends: '2027-09-30' }))).toBe('Your plan is cancelled.')
    expect(doneLine('keep', usage(), plan({ ends: '2027-09-30' }))).toBeNull()
    expect(doneLine('stay', usage(), plan({ waiting: { offer: null, on: '2027-09-30' } }))).toBeNull()
    expect(doneLine('pay', usage(), plan({ owed: bill() }))).toBeNull()
    expect(doneLine('pay', usage(), plan())).toBe('Paid. Thank you. We still charge your Visa ending in 4242 next time.')
    expect(doneLine('pay', usage(), plan({ card: null }))).toBe('Paid. Thank you.')
  })
  it('a change that waits cost nothing, and one that is still on its way is not called done', () => {
    expect(doneLine('change', usage(), plan({ waiting: { offer: { plan: 'starter', period: 'year' }, on: '2027-09-30' } }))).toContain('Nothing was charged')
    const behind = plan({ offer: { plan: 'business', period: 'year' } })
    expect(isBehind(usage(), behind)).toBe(true)
    expect(doneLine('change', usage(), behind)).toContain('in a few seconds')
    expect(doneLine('change', usage(), plan())).toBe("You're on Pro, paid by the year.")
  })
})

it('counts views against the limit, or says there is none', () => {
  const limit = { included: 3_000_000, left: 0, topupLeft: 100_000, topupUsed: 0, status: 'fine', stopsAt: null, runsOutOn: null, next: { kind: 'none' } } as const
  expect(viewsLine(usage({ limit }))).toEqual({ main: '5,000 of 3,000,000 this year', more: '100,000 extra views left' })
  expect(viewsLine(usage({ planTier: 'pro_lifetime', plan: null })).more).toBe('No view limit')
})

it('has no em dashes', () => {
  const said = [plan(), plan({ owed: bill() }), plan({ ends: '2027-09-30' }), plan({ waiting: { offer: null, on: '2027-09-30' } })].map((p) => [problemOf(usage(), p), switchFor(usage(), p), cancelWords(usage(), p), doneLine('change', usage(), p)])
  expect(all(said)).not.toContain('—')
})
