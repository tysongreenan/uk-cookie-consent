import { describe, expect, it } from 'vitest'
import type { UsageSummary } from './plan-usage'
import { formatCount, formatPace, longDay, noLimitLine, noticeFor, percentUsed, remaining, stepCopy } from './usage-copy'

const usage = (limit: Partial<NonNullable<UsageSummary['limit']>> | null, rest: Partial<UsageSummary> = {}): UsageSummary => ({
  planTier: 'free', plan: 'free', ownsLifetime: false, used: 1_000, about: false, resetsOn: '2027-04-01', limitFrom: null, monthlyPace: 1_500,
  banners: [], deletedBannerViews: 0, months: [], topups: [],
  limit: limit && { included: 1_000, topupLeft: 0, status: 'fine', stopsAt: null, runsOutOn: null, next: { kind: 'none' }, ...limit },
  ...rest,
})

describe('noticeFor', () => {
  it('says nothing without a limit or while all is well', () => {
    expect(noticeFor(usage(null))).toBeNull()
    expect(noticeFor(usage({ status: 'fine' }))).toBeNull()
  })

  it('says a stopped banner is off and when it comes back', () => {
    const notice = noticeFor(usage({ status: 'stopped', stopsAt: '2027-03-10T00:00:00' }))
    expect(notice).toMatchObject({ tone: 'urgent', title: 'Your banner is off' })
    expect(notice!.body).toContain('April 1')
  })

  it('names the day a Free banner stops, and only if that is before the reset', () => {
    expect(noticeFor(usage({ status: 'over', stopsAt: '2027-03-25T00:00:00' }))!.title).toBe('Your banner stops on March 25')
    expect(noticeFor(usage({ status: 'over', stopsAt: '2027-04-02T00:00:00' }))!.body).toContain('stays on')
  })

  it('never tells a paying customer their banner will stop', () => {
    for (const plan of ['starter', 'pro_annual', 'business', 'business_max'] as const) {
      const notice = noticeFor(usage({ status: 'over' }, { plan, planTier: plan }))!
      expect(notice.tone).toBe('warn')
      expect(notice.body).toContain('Your banner stays on')
    }
  })
})

it('noLimitLine never leaves someone without a limit thinking they are over one', () => {
  const plan = { plan: 'pro_annual', planTier: 'pro_annual' } as const
  expect(noLimitLine(usage({}))).toBeNull()
  expect(noLimitLine(usage(null, plan))).toContain('no view limit today')
  expect(noLimitLine(usage(null, { ...plan, limitFrom: '2027-06-01' }))).toContain('From June 1, your plan includes 250,000 views')
  expect(noLimitLine(usage(null, { ...plan, ownsLifetime: true }))).toContain('own Pro for life')
})

it('stepCopy asks for the right money', () => {
  expect(stepCopy({ kind: 'none' }, usage({}))).toBeNull()
  expect(stepCopy({ kind: 'topup', count: 2 }, usage({}))!.label).toBe('Add 20,000 views for $10')
  expect(stepCopy({ kind: 'plan', plan: 'pro_annual' }, usage({}))!.label).toBe('Move up to Pro, $99 a year')
})

it('numbers', () => {
  expect(percentUsed(999, 1_000)).toBe(99)
  expect(percentUsed(1_000, 1_000)).toBe(100)
  expect(percentUsed(2_500, 1_000)).toBe(250)
  expect(formatPace(38_821)).toBe('about 39,000 views')
  expect(formatCount(410_006, true)).toBe('410,000')
  expect(formatCount(410_006, false)).toBe('410,006')
  expect(longDay('2027-04-01')).toBe('April 1')
  expect(remaining(usage({ topupLeft: 500 }, { used: 400 }))).toBe(1_100)
})
