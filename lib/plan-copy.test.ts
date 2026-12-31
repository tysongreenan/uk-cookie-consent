import { describe, expect, it } from 'vitest'
import { CARD_PLANS, PLAN_POINTS, RUN_OUT_LINE, compareGroups, comparePrice, pointsFor, viewsInfo, type PlanPoints } from './plan-copy'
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
    expect(viewsInfo('pro_annual')).toEqual(['3 million a year. Use them in any month.', '$5 adds 100,000 views.', 'Run out? Your banner stays on.'])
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
    expect(words(pointsFor('business'))).toEqual(['Download consent logs', 'Monthly report', 'Cheaper extra views'])
    expect(words(pointsFor('business_max'))).toEqual(['Download consent logs', 'Monthly report', 'Cheaper extra views', 'Support from a person'])
    expect(words(pointsFor('business', true))).toEqual(['Download consent logs', 'Monthly report'])
    expect(words(pointsFor('business_max', true))).toEqual(['Download consent logs', 'Monthly report', 'Support from a person'])
  })
})

describe('comparison table', () => {
  const rows = compareGroups().flatMap((group) => group.rows)
  const cells = (label: string, from = rows) => {
    const row = from.find((r) => r.label === label)!
    return CARD_PLANS.map((card) => row.cells[card])
  }

  it('says what each plan really has', () => {
    expect(new Set(rows.map((row) => row.label)).size).toBe(rows.length)
    expect(rows.length).toBe(20)
    expect(cells('Views a month')).toEqual(['1,000', '10,000', '250,000', '1M or 6M'])
    expect(cells('One total for the year')).toEqual([false, '120,000', '3M', '12M or 72M'])
    expect(cells('Banner stays on when views run out')).toEqual(['7 days', true, true, true])
    expect(cells('Banners')).toEqual(['1', '1', 'Unlimited', 'Unlimited'])
    expect(cells('No "Powered by" link')).toEqual([false, true, true, true])
    expect(cells('Consent logs')).toEqual([false, false, true, true])
    expect(cells('Download consent logs')).toEqual([false, false, false, true])
  })

  it('a yes for Business is true on both sizes', () => {
    for (const [key, value] of Object.entries(PLAN_FEATURES.business)) {
      if (typeof value === 'boolean') expect([key, PLAN_FEATURES.business_max[key as keyof typeof PLAN_FEATURES.business_max]]).toEqual([key, value])
    }
  })

  it('shows both Business prices, and what a lifetime owner pays', () => {
    expect(CARD_PLANS.map((card) => comparePrice(card).price)).toEqual(['$0', '$49', '$99', '$199 or $325'])
    expect(CARD_PLANS.map((card) => comparePrice(card, 'year', true).price)).toEqual(['$0', '$49', '$49', '$199 or $325'])
  })

  it('follows the switch: monthly prices, and no year total to hold back for', () => {
    expect(CARD_PLANS.map((card) => comparePrice(card, 'month'))).toEqual([
      { price: '$0', line: 'No card needed' }, { price: '$6', line: 'USD a month' }, { price: '$12', line: 'USD a month' }, { price: '$24 or $39', line: 'USD a month, by size' },
    ])
    // Their own price is sold by the year only.
    expect(comparePrice('pro_annual', 'month', true)).toEqual({ price: '$49', line: 'USD a year' })
    const monthly = compareGroups('month').flatMap((group) => group.rows)
    // The same rows in the same order, so the table keeps its height.
    expect(monthly.map((row) => row.label)).toEqual(rows.map((row) => row.label))
    expect(cells('Views a month', monthly)).toEqual(cells('Views a month'))
    expect(cells('One total for the year', monthly)).toEqual([false, false, false, false])
    expect(cells('Views start again', monthly)).toEqual(Array(4).fill('Every month'))
    expect(viewsInfo('business_max', 'month')[0]).toBe("Starts again every month. Unused views don't carry over.")
    expect(viewsInfo('free', 'month')).toEqual(viewsInfo('free'))
  })

  it('never shows a lifetime owner a view limit they do not have', () => {
    const own = compareGroups('year', true).flatMap((group) => group.rows)
    expect(cells('Views a month', own)).toEqual(['1,000', '10,000', 'No limit for you', 'No limit for you'])
    expect(own.some((row) => /Extra views|run out|One total/.test(row.label))).toBe(false)
  })

  it('explains a row in one sentence', () => {
    for (const { label, info } of rows) if (info) expect([label, info.match(/\.(\s|$)/g)?.length]).toEqual([label, 1])
  })
})
