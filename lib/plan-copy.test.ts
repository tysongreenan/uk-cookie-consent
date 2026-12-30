import { describe, expect, it } from 'vitest'
import { PLAN_POINTS, RUN_OUT_LINE, pointsFor, viewsInfo, type PlanPoints } from './plan-copy'
import { PLAN_FEATURES } from './plan-restrictions'
import { PLAN_ORDER, PLAN_SETTINGS } from './plan-settings'
import { translations } from './translations'

const words = ({ points }: PlanPoints) => points.map(({ text }) => text)

describe('plan cards', () => {
  it('stay short', () => {
    for (const plan of PLAN_ORDER) for (const noLimit of [false, true]) {
      const { points } = pointsFor(plan, noLimit)
      expect(points.length).toBeGreaterThan(0)
      expect(points.length).toBeLessThanOrEqual(4)
      for (const { text } of points) expect(text.split(' ').length, text).toBeLessThanOrEqual(4)
    }
  })

  it('name the right number of languages', () => {
    expect(words(PLAN_POINTS.free)).toContain(`${Object.keys(translations).length} languages`)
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
    expect([free.hasChoiceTotals, starter.hasChoiceTotals]).toEqual([false, true])
    expect([pro, PLAN_FEATURES.business, PLAN_FEATURES.business_max].map((plan) => plan.hasConsentExport && plan.hasMonthlyReport)).toEqual([false, true, true])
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

  it('Business says what it adds, and support only on the size that has it', () => {
    expect(PLAN_SETTINGS.business.topupViews).toBeGreaterThan(PLAN_SETTINGS.pro_annual.topupViews)
    expect(words(pointsFor('business'))).toEqual(['Download consent records', 'Monthly report', 'Cheaper extra views'])
    expect(words(pointsFor('business_max'))).toEqual(['Download consent records', 'Monthly report', 'Cheaper extra views', 'Support from a person'])
    expect(words(pointsFor('business', true))).toEqual(['Download consent records', 'Monthly report'])
    expect(words(pointsFor('business_max', true))).toEqual(['Download consent records', 'Monthly report', 'Support from a person'])
  })
})
