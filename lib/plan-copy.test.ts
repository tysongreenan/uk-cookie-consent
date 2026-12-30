import { describe, expect, it } from 'vitest'
import { PLAN_POINTS, pointsFor } from './plan-copy'
import { PLAN_FEATURES } from './plan-restrictions'
import { PLAN_ORDER } from './plan-settings'
import { translations } from './translations'

describe('plan cards', () => {
  it('stay short', () => {
    for (const plan of PLAN_ORDER) for (const noLimit of [false, true]) {
      expect(pointsFor(plan, noLimit).points.length).toBeLessThanOrEqual(5)
    }
  })

  it('name the right number of languages', () => {
    expect(PLAN_POINTS.free.points).toContain(`Shows in ${Object.keys(translations).length} languages`)
  })

  it('only list what a plan has and the one before it lacks', () => {
    const { free, starter, pro_annual: pro } = PLAN_FEATURES
    expect([free.maxBanners, free.hasBrandingRemoval, free.hasAccessibilityMenu]).toEqual([1, false, true])
    expect([starter.maxBanners, starter.hasBrandingRemoval, starter.supportLevel]).toEqual([1, true, 'email'])
    expect(pro.maxBanners).toBe('unlimited')
    for (const key of ['hasGeoTargeting', 'hasConsentLogs', 'hasInternalAnalytics', 'hasPrivacyPolicyGenerator'] as const) {
      expect([key, starter[key], pro[key]]).toEqual([key, false, true])
    }
  })

  it('"Everything in" is true: no plan loses a feature the smaller one has', () => {
    PLAN_ORDER.slice(1).forEach((plan, i) => {
      const [smaller, bigger] = [PLAN_FEATURES[PLAN_ORDER[i]], PLAN_FEATURES[plan]]
      for (const [key, value] of Object.entries(smaller)) if (value === true) expect([plan, key, bigger[key as keyof typeof bigger]]).toEqual([plan, key, true])
    })
  })

  it('counts Business against Pro from the settings', () => {
    expect(pointsFor('business').points).toEqual(['4 times the views of Pro'])
    expect(pointsFor('business_max').points).toEqual(['24 times the views of Pro', 'Support from a person'])
    expect(pointsFor('business_max', true).points).toEqual(['Support from a person'])
  })
})
