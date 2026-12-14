import { describe, expect, it, vi } from 'vitest'
import {
  FULL_COUNT_UNTIL,
  SAMPLED_VIEW_WEIGHT,
  SAMPLE_PAID_ABOVE_VIEWS_30D,
  buildFreeViewCounterJs,
  paidSampleWeightFor,
  sectionPath,
  safeViewWeight,
  viewMonth,
  viewWeightFor,
} from './free-views'

const U = '11111111-1111-4111-8111-111111111111'
const B = '33333333-3333-4333-8333-333333333333'

function run(weight: number, random: number) {
  const beacons: string[] = []
  const js = buildFreeViewCounterJs({ userId: U, bannerId: B, weight, trackUrl: 'https://x/api/v1/track' })
  const navigator = { sendBeacon: (_url: string, blob: { parts: string[] }) => { beacons.push(blob.parts[0]); return true } }
  class Blob { constructor(public parts: string[]) {} }
  const math = Object.assign(Object.create(Math), { random: () => random })
  new Function('navigator', 'Blob', 'Math', `${js}; _cbCountFreeView();`)(navigator, Blob, math)
  return beacons.map((b) => JSON.parse(b))
}

describe('free view counting', () => {
  it('uses the first day of the UTC month', () => {
    expect(viewMonth(new Date('2026-12-31T23:59:59Z'))).toBe('2026-12-01')
    expect(viewMonth(new Date('2027-01-01T00:00:00Z'))).toBe('2027-01-01')
  })

  it('counts every view until a banner is far past the limit, then samples', () => {
    expect(viewWeightFor(null)).toBe(1)
    expect(viewWeightFor(FULL_COUNT_UNTIL - 1)).toBe(1)
    expect(viewWeightFor(FULL_COUNT_UNTIL)).toBe(SAMPLED_VIEW_WEIGHT)
  })

  it('accepts only the weights the script can send', () => {
    expect(safeViewWeight(SAMPLED_VIEW_WEIGHT)).toBe(SAMPLED_VIEW_WEIGHT)
    expect(safeViewWeight(1000000)).toBe(1)
    expect(safeViewWeight('20')).toBe(1)
    expect(safeViewWeight(undefined)).toBe(1)
  })

  it('sends one view per banner view when not sampling', () => {
    expect(run(1, 0.99)).toEqual([{ userId: U, bannerId: B, events: [{ type: 'view', weight: 1 }] }])
  })

  it('sends about 1 in 20 views when sampling, each worth 20', () => {
    expect(run(SAMPLED_VIEW_WEIGHT, 0.5)).toEqual([])
    expect(run(SAMPLED_VIEW_WEIGHT, 0.01)).toEqual([
      { userId: U, bannerId: B, events: [{ type: 'view', weight: SAMPLED_VIEW_WEIGHT }] },
    ])
  })

  it('samples a paid banner only once it is very busy', () => {
    expect(paidSampleWeightFor(undefined)).toBe(1)
    expect(paidSampleWeightFor(SAMPLE_PAID_ABOVE_VIEWS_30D - 1)).toBe(1)
    expect(paidSampleWeightFor(SAMPLE_PAID_ABOVE_VIEWS_30D)).toBe(SAMPLED_VIEW_WEIGHT)
  })

  it('groups pages by their first section', () => {
    expect(sectionPath('/')).toBe('/')
    expect(sectionPath('')).toBe('/')
    expect(sectionPath('/products')).toBe('/products')
    expect(sectionPath('/products/')).toBe('/products')
    expect(sectionPath('/products/shoes/123')).toBe('/products/*')
  })
})
