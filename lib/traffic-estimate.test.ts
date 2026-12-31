import { describe, expect, it } from 'vitest'
import { PLAN_ORDER, PLAN_SETTINGS } from './plan-settings'
import { VIEWS_PER_VISITOR, VISITOR_CHOICES } from './traffic-estimate'

describe('VISITOR_CHOICES', () => {
  it('has one choice per plan limit, then "Not sure"', () => {
    expect(VISITOR_CHOICES.map(({ label, answer }) => [label, answer.plan])).toEqual([
      ['Up to 1,000', 'free'], ['Up to 10,000', 'starter'], ['Up to 250,000', 'pro_annual'], ['Up to 1M', 'business'], ['Over 1M', 'business_max'], ['Not sure', 'free'],
    ])
  })

  it('never promises more visitors than the plan has views for', () => {
    for (const plan of PLAN_ORDER) {
      const { basis } = VISITOR_CHOICES.find(({ value }) => value === plan)!.answer
      const [, number, million] = basis.match(/about ([\d.,]+)( million)? visitors/)!
      expect(Number(number.replace(/,/g, '')) * (million ? 1_000_000 : 1) * VIEWS_PER_VISITOR, plan).toBeLessThanOrEqual(PLAN_SETTINGS[plan].monthlyViews)
    }
  })
})
