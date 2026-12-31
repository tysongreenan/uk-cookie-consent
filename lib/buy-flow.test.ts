import { describe, expect, it } from 'vitest'
import { LEAST_SAVING, askedPlan, buyPath, choicePoints, offerFor, periodQuery, pricingBackPath, readBuyPath, yearSaving } from './buy-flow'
import { REFUND_LINE, YEARLY_PLANS, priceOf } from './plan-settings'
import { resolveSignupCallbackUrl } from './signup-form'

const now = new Date('2026-03-11T12:00:00Z')
const month = { kind: 'month', paid: true, start: '2026-03-01', end: '2026-03-31', countFrom: '2026-03-01' }
const year = { kind: 'year', paid: true, start: '2026-03-01', end: '2027-03-01', countFrom: '2026-03-01' }
const account = (usage: Record<string, unknown> = {}, access = 'owner') =>
  ({ access, ownerName: 'Alex', usage: { planTier: usage.plan ?? 'free', plan: 'free', billing: null, ownsLifetime: false, limit: { included: 1 }, period: month, ends: null, ...usage } }) as any
const offer = (usage: Record<string, unknown>, plan: any) => offerFor(account(usage), plan, now)

describe('the choice', () => {
  it('works the saving out from the prices, and never claims more than it is', () => {
    for (const plan of YEARLY_PLANS) {
      const twelve = priceOf(plan, 'month') * 12
      expect(priceOf(plan)).toBeLessThanOrEqual(twelve * (1 - yearSaving(plan) / 100))
      expect(priceOf(plan)).toBeGreaterThan(twelve * (1 - (yearSaving(plan) + 1) / 100))
      // The one number on the switch stands above every card.
      expect(yearSaving(plan)).toBeGreaterThanOrEqual(LEAST_SAVING)
    }
    expect(LEAST_SAVING).toBeGreaterThan(0)
  })

  it('says how views and stopping work for each', () => {
    expect(choicePoints('pro_annual', 'year')).toEqual(['One total of 3M views for the year', 'Full refund in your first 30 days'])
    expect(choicePoints('business_max', 'month')).toEqual(['6 million views each month', 'Cancel any time'])
    expect(choicePoints('business', 'year', { noLimit: true, today: 'About $5 today' }).slice(0, 2)).toEqual(['About $5 today', 'No view limit for you'])
    for (const period of ['month', 'year'] as const) expect(REFUND_LINE[period]).toContain(choicePoints('starter', period).at(-1))
  })
})

describe('addresses', () => {
  it('keep the plan, the size and the period through signing up', () => {
    for (const plan of YEARLY_PLANS) {
      for (const period of ['month', 'year'] as const) {
        const path = buyPath(plan, period, 'pay')
        expect(resolveSignupCallbackUrl(path)).toBe(path)
        expect(path).toContain('checkout=1')
        expect(readBuyPath(path)).toEqual({ plan, period })
        expect(pricingBackPath({ plan, period })).toBe(`/pricing?buy=${plan}&period=${period}&back=1`)
      }
    }
  })

  it('name only plans that are for sale, on our own page', () => {
    expect(readBuyPath('/upgrade?plan=starter')).toEqual({ plan: 'starter', period: 'year' })
    for (const path of ['/upgrade', '/upgrade?plan=free', '/upgrade?billing=annual', '/dashboard?plan=starter', 'https://evil.example/upgrade?plan=starter']) expect(readBuyPath(path)).toBeNull()
    expect([periodQuery('month'), periodQuery('year'), periodQuery(null)]).toEqual(['?period=month', '', ''])
    expect(askedPlan('pro_lifetime')).toBeNull()
  })
})

describe('who can buy what', () => {
  it('Free picks monthly or yearly, at the plan’s own price', () => {
    expect(offer({}, 'business_max')).toEqual({ kind: 'choose', periods: ['month', 'year'], moving: false, noLimit: false, today: {} })
  })

  it('paying by the month: a bigger plan either way, the same plan only by the year', () => {
    const has = { plan: 'pro_annual', billing: 'month' }
    const bigger = offer(has, 'business') as any
    // 20 of 30 days left: 12 more a month, or a year less two thirds of the 12 already paid.
    expect(bigger).toMatchObject({ periods: ['month', 'year'], moving: true, today: { month: 'About $8 today, for the rest of your month', year: "About $191 today, less what's left of your month" } })
    expect(offer(has, 'pro_annual')).toMatchObject({ periods: ['year'], moving: true })
    expect(offer(has, 'starter')).toMatchObject({ kind: 'no', title: 'You have Pro' })
  })

  it('paying by the year: a bigger plan by the year only', () => {
    const has = { plan: 'starter', billing: 'year', period: year }
    expect(offer(has, 'pro_annual')).toMatchObject({ periods: ['year'], moving: true, today: { year: 'About $49 today, for the rest of your year' } })
    expect(offer(has, 'starter')).toMatchObject({ kind: 'no' })
  })

  it('is not offered to people who can’t buy it', () => {
    expect(offer({ planTier: 'pro_lifetime', plan: null, ownsLifetime: true }, 'pro_annual')).toMatchObject({ kind: 'no', link: { href: '/upgrade' } })
    expect(offer({ planTier: 'pro_lifetime', plan: null, ownsLifetime: true }, 'business')).toMatchObject({ kind: 'choose', noLimit: true, moving: false })
    expect(offer({ planTier: 'enterprise', plan: null }, 'business')).toMatchObject({ kind: 'no', title: 'You have a custom plan' })
    expect(offer({ plan: 'starter', billing: 'year', ends: { on: '2026-09-01', then: 'free' } }, 'business')).toMatchObject({ kind: 'no', link: { href: '/dashboard/billing' } })
    expect(offerFor(account({}, 'member'), 'starter')).toMatchObject({ kind: 'no', title: 'Ask the workspace owner' })
  })
})
