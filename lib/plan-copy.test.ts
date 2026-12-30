import { describe, expect, it } from 'vitest'
import { PLAN_POINTS, RUN_OUT_LINE, pointsFor, viewsInfo } from './plan-copy'
import { PLAN_FEATURES } from './plan-restrictions'
import { PLAN_ORDER } from './plan-settings'
import { translations } from './translations'

describe('plan cards', () => {
  it('stay short', () => {
    for (const plan of PLAN_ORDER) for (const noLimit of [false, true]) {
      const { points } = pointsFor(plan, noLimit)
      expect(points.length).toBeLessThanOrEqual(3)
      for (const point of points) expect(point.split(' ').length, point).toBeLessThanOrEqual(4)
    }
  })

  it('name the right number of languages', () => {
    expect(PLAN_POINTS.free.points).toContain(`${Object.keys(translations).length} languages`)
  })

  it('explain a plan in three lines behind the icon', () => {
    expect(viewsInfo('pro_annual')).toEqual(['3 million for the year, in any month.', '$5 adds 100,000 views.', 'Run out? Your banner stays on.'])
    expect(viewsInfo('free')).toEqual(['Starts again every month.', '$5 adds 10,000 views.', 'Run out? The banner stops after 7 days.'])
    expect(RUN_OUT_LINE).toBe('Run out? Add more views for $5. Paid banners stay on; free ones stop after 7 days.')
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
    expect(pointsFor('business').points).toEqual(["4 times Pro's views"])
    expect(pointsFor('business_max').points).toEqual(["24 times Pro's views", 'Support from a person'])
    expect(pointsFor('business_max', true).points).toEqual(['Support from a person'])
  })
})
