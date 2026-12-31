import { afterEach, describe, expect, it, vi } from 'vitest'
import { PLAN_ORDER, PLAN_SETTINGS, TOPUP_USD, cheapestPlan, newPricingFrom, newPricingOn, yearlyCost } from './plan-settings'
import { PLAN_FEATURES, canAccessFeature, canAccessFeatureWithFreeze, canCreateBanner, canUseLayout, hasProFeatures } from './plan-restrictions'

afterEach(() => vi.unstubAllEnvs())

describe('the off switch', () => {
  const now = new Date('2027-02-10T12:00:00Z')

  it('is off unless it holds a date that has arrived', () => {
    for (const value of [undefined, '', '0', 'false', 'true', '1', 'soon', '2027-02-30', '2027-02-11']) {
      vi.stubEnv('NEW_PRICING_FROM', value as string)
      expect(newPricingOn(now), String(value)).toBe(false)
    }
  })

  it('is on from the start of its date', () => {
    vi.stubEnv('NEW_PRICING_FROM', '2027-02-10')
    expect(newPricingFrom(now)).toEqual(new Date('2027-02-10T00:00:00Z'))
  })
})

describe('plan settings', () => {
  it('gives more views, and cheaper top-ups, on every bigger plan', () => {
    for (let i = 1; i < PLAN_ORDER.length; i++) {
      const smaller = PLAN_SETTINGS[PLAN_ORDER[i - 1]]
      const bigger = PLAN_SETTINGS[PLAN_ORDER[i]]
      expect(bigger.yearlyUsd).toBeGreaterThan(smaller.yearlyUsd)
      expect(bigger.monthlyViews).toBeGreaterThan(smaller.monthlyViews)
      expect(bigger.topupViews).toBeGreaterThan(smaller.topupViews)
    }
  })

  it('only ever stops a Free banner', () => {
    expect(PLAN_ORDER.filter((plan) => PLAN_SETTINGS[plan].whenOver === 'stop')).toEqual(['free'])
  })

  it('counts top-ups in the yearly cost', () => {
    const { monthlyViews, topupViews } = PLAN_SETTINGS.free
    expect(yearlyCost('free', monthlyViews)).toBe(0)
    expect(yearlyCost('free', monthlyViews + topupViews / 12)).toBe(TOPUP_USD)
  })

  it('finds the cheapest plan at any pace', () => {
    for (const plan of PLAN_ORDER) expect(cheapestPlan(PLAN_SETTINGS[plan].monthlyViews)).toBe(plan)
    expect(cheapestPlan(0)).toBe('free')
    for (const views of [1_500, 9_000, 30_000, 400_000, 900_000, 20_000_000]) {
      const best = yearlyCost(cheapestPlan(views), views)
      for (const plan of PLAN_ORDER) expect(best).toBeLessThanOrEqual(yearlyCost(plan, views))
    }
  })
})

describe('what the new plans include', () => {
  it('Starter: one banner without "Powered by"; the Pro tools stay on Pro', () => {
    expect(canCreateBanner('starter', 0)).toBe(true)
    expect(canCreateBanner('starter', 1)).toBe(false)
    expect(canAccessFeature('starter', 'hasBrandingRemoval')).toBe(true)
    for (const feature of ['hasInternalAnalytics', 'hasGA4Integration', 'hasGeoTargeting', 'hasConsentLogs', 'hasPrivacyPolicyGenerator', 'hasTeamCollaboration', 'hasDataAccessRequests'] as const) {
      expect(canAccessFeatureWithFreeze('starter', feature), feature).toBe(false)
    }
    expect(canUseLayout('starter', 'modal-center')).toBe(false)
    expect(hasProFeatures('starter')).toBe(false)
  })

  it.each(['business', 'business_max'] as const)('%s: everything Pro has, plus the records as a file and a monthly report', (tier) => {
    expect([PLAN_FEATURES.pro_annual.hasConsentExport, PLAN_FEATURES[tier].hasConsentExport]).toEqual([false, true])
    expect([PLAN_FEATURES.pro_annual.hasMonthlyReport, PLAN_FEATURES[tier].hasMonthlyReport]).toEqual([false, true])
    const { tier: _t, supportLevel: _s, hasConsentExport: _e, hasMonthlyReport: _r, ...pro } = PLAN_FEATURES.pro_annual
    expect(PLAN_FEATURES[tier]).toMatchObject(pro)
    expect(canAccessFeatureWithFreeze(tier, 'hasAccessibilityCustomization', '2020-01-01')).toBe(true)
    expect(canUseLayout(tier, 'modal-center')).toBe(true)
  })

  it('leaves the plans people already have as they were', () => {
    for (const tier of ['pro', 'pro_lifetime', 'pro_annual', 'enterprise'] as const) expect(hasProFeatures(tier)).toBe(true)
    expect(hasProFeatures('free')).toBe(false)
    expect(hasProFeatures(null)).toBe(false)
  })
})
