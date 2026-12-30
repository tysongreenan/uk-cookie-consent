import { describe, expect, it, vi } from 'vitest'
import {
  FULL_COUNT_UNTIL,
  SAMPLED_VIEW_WEIGHT,
  SAMPLE_PAID_ABOVE_VIEWS_30D,
  buildFreeViewCounterJs,
  paidViewsLast30Days,
  paidWindowStart,
  paidSampleWeightFor,
  sectionPath,
  safeViewWeight,
  viewMonth,
  viewWeightFor,
} from './free-views'

const U = '11111111-1111-4111-8111-111111111111'
const B = '33333333-3333-4333-8333-333333333333'

function run(weight: number, random: number, month?: string) {
  const beacons: string[] = []
  const js = buildFreeViewCounterJs({ userId: U, bannerId: B, weight, month, trackUrl: 'https://x/api/v1/track' })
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

  it('reports every view with weight 1 when the script was baked for a past month', () => {
    expect(run(SAMPLED_VIEW_WEIGHT, 0.99, '2020-01-01')).toEqual([
      { userId: U, bannerId: B, events: [{ type: 'view', weight: 1 }] },
    ])
    expect(run(SAMPLED_VIEW_WEIGHT, 0.99, viewMonth())).toEqual([])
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

  it('covers today plus the previous 29 UTC dates', async () => {
    const now = new Date('2026-12-14T23:30:00Z')
    expect(paidWindowStart(now)).toBe('2026-11-15')
    expect(paidWindowStart(new Date('2026-03-05T00:10:00Z'))).toBe('2026-02-04')
    const gte = vi.fn(async () => ({ data: [{ impressions: 5 }, { impressions: null }, { impressions: 7 }], error: null }))
    const supabase = { from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ gte }) }) }) }) }
    expect(await paidViewsLast30Days(supabase, U, B, now)).toBe(12)
    expect(gte).toHaveBeenCalledWith('date', '2026-11-15')
  })

  it('returns 0 when the lookup fails', async () => {
    const boom = { from: () => { throw new Error('down') } }
    expect(await paidViewsLast30Days(boom, U, B)).toBeNull()
    const errored = { from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ gte: async () => ({ data: null, error: { message: 'x' } }) }) }) }) }) }
    expect(await paidViewsLast30Days(errored, U, B)).toBeNull()
  })
})
