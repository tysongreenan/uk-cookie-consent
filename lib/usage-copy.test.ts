import { describe, expect, it } from 'vitest'
import type { UsageSummary } from './plan-usage'
import { boughtLine, endLine, formatCount, formatPace, limitWords, longDay, noLimitLine, noticeFor, paysWords, percentUsed, renewLine, resetDay, stepCopy, stepFor, yearExplained } from './usage-copy'

const MONTH = { kind: 'month', paid: false, start: '2027-03-01', end: '2027-04-01', countFrom: '2027-03-01' } as const
/** Half of this billing year is left on the day the tests look. */
const YEAR = { kind: 'year', paid: true, start: '2026-09-30', end: '2027-09-30', countFrom: '2026-09-30' } as const
const NOW = new Date('2027-03-15T12:00:00Z')

const usage = (limit: Partial<NonNullable<UsageSummary['limit']>> | null, rest: Partial<UsageSummary> = {}): UsageSummary => ({
  planTier: 'free', plan: 'free', billing: null, renewsOn: null, ownsLifetime: false, used: 1_000, about: false, resetsOn: '2027-04-01', limitFrom: null, period: MONTH, usedThisMonth: rest.used ?? 1_000, partYear: false, fix: null, ends: null, paymentDue: false, monthlyPace: 1_500,
  banners: [], deletedBannerViews: 0, months: [], topups: [],
  limit: limit && { included: 1_000, left: 0, topupLeft: 0, topupUsed: 0, status: 'fine', stopsAt: null, runsOutOn: null, next: { kind: 'none' }, ...limit },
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
  expect(noLimitLine(usage(null, { ...plan, limitFrom: '2027-06-01' }))).toContain('From June 1, your plan includes 3,000,000 views a year')
  expect(noLimitLine(usage(null, { ...plan, ownsLifetime: true }))).toContain('own Pro for life')
})

it('on a yearly total, speaks of the year and never of the month', () => {
  const paid = { plan: 'pro_annual', planTier: 'pro_annual', period: YEAR, resetsOn: '2027-09-30' } as const
  const over = noticeFor(usage({ status: 'over', included: 3_000_000 }, { ...paid, used: 3_100_000 }), NOW)!
  expect(over.title).toBe("This year's views are used up")
  expect(over.body).toContain('starts again on September 30, 2027')
  const near = noticeFor(usage({ status: 'near', included: 3_000_000, left: 300_000 }, { ...paid, used: 2_700_000 }), NOW)!
  expect(near.title).toBe("You've used 90% of your views for the year")
  for (const { title, body } of [over, near]) expect(`${title} ${body}`).not.toMatch(/month/)
})

it('says what moving up partway adds before anyone pays', () => {
  const starter = usage({}, { plan: 'starter', planTier: 'starter', period: YEAR, resetsOn: '2027-09-30' })
  const copy = stepCopy({ kind: 'plan', plan: 'pro_annual' }, starter, NOW)!
  // 199 of 365 days are left, today included: that share of the 2,880,000 views between the plans.
  expect(copy.why).toContain('adds 1,570,192 views to this year')
  expect(copy.label).toMatch(/^Move up to Pro for about \$\d+ now$/)
})

it('stepCopy asks for the right money', () => {
  expect(stepCopy({ kind: 'none' }, usage({}))).toBeNull()
  expect(stepCopy({ kind: 'topup', count: 2 }, usage({}))!.label).toBe('Add 20,000 views for $10')
  expect(stepCopy({ kind: 'plan', plan: 'pro_annual' }, usage({}))!.label).toBe('Move up to Pro, $99 a year')
  expect(stepCopy({ kind: 'plan', plan: 'pro_annual' }, usage({}), NOW, 'month')!.label).toBe('Move up to Pro, $12 a month')
})

it('numbers', () => {
  expect(percentUsed(999, 1_000)).toBe(99)
  expect(percentUsed(1_000, 1_000)).toBe(100)
  expect(percentUsed(2_500, 1_000)).toBe(250)
  expect(formatPace(38_821)).toBe('about 39,000 views')
  expect(formatCount(410_006, true)).toBe('410,000')
  expect(formatCount(410_006, false)).toBe('410,006')
  expect(longDay('2027-04-01')).toBe('April 1')
})

describe('a smaller limit on its way', () => {
  const topup = { step: { kind: 'topup', count: 1 }, topupUsd: 20 } as const

  it('tells an old Free account it would run out, what that means and the cheapest fix', () => {
    const notice = noticeFor(usage(null, { limitFrom: '2027-06-01', monthlyPace: 4_200, fix: topup }))!
    expect(notice).toMatchObject({ tone: 'warn', title: 'From June 1, you have 1,000 views a month' })
    expect(notice.body).toContain('about 4,200 views a month')
    expect(notice.body).toContain('the banner stops')
    expect(notice.body).toContain('$5 adds 10,000 views, about $20 a year')
  })

  it('names a plan when that is cheaper, never says a paid banner stops, and keeps quiet when the views fit', () => {
    const paid = usage(null, { plan: 'pro_annual', planTier: 'pro_annual', limitFrom: '2027-06-01', monthlyPace: 410_000, fix: { step: { kind: 'plan', plan: 'business' }, topupUsd: 0 } })
    expect(noticeFor(paid)!.body).toContain('Your banner stays on. The cheapest fix: Business, 1 million views, $199 a year.')
    expect(stepFor(paid)).toEqual({ kind: 'plan', plan: 'business' })
    // Views can't be bought before the limit starts.
    expect(stepFor(usage(null, { limitFrom: '2027-06-01', fix: topup }))).toBeNull()
    expect(noticeFor(usage(null, { limitFrom: '2027-06-01' }))).toBeNull()
  })

  it('a banner that is about to stop still comes first', () => {
    expect(noticeFor(usage({ status: 'over', stopsAt: '2027-03-25T00:00:00' }, { fix: topup }))!.title).toBe('Your banner stops on March 25')
  })
})

it('endLine says when a cancelled plan ends and what comes after', () => {
  expect(endLine(usage({}))).toBeNull()
  const free = endLine(usage({}, { ends: { on: '2027-11-08', then: 'free' }, monthlyPace: 6_000 }))!
  expect(free).toContain("ends on November 8, 2027, and won't renew. Then you're on Free, with 1,000 views a month.")
  expect(free).toContain('the banner would stop')
  expect(endLine(usage({}, { ends: { on: '2027-11-08', then: 'free' }, monthlyPace: 600 }))).not.toContain('stop')
  expect(endLine(usage(null, { ends: { on: '2027-11-08', then: 'pro_lifetime' } }))).toContain('you keep Pro, with no view limit')
})

it('gives a real number as the reason to move up, even before there is a pace', () => {
  const step = { kind: 'plan', plan: 'pro_annual' } as const
  expect(stepCopy(step, usage({}, { monthlyPace: 90_000 }))!.why).toContain('At about 90,000 views a month')
  expect(stepCopy(step, usage({}, { used: 60_000, monthlyPace: null }))!.why).toMatch(/^With 60,000 views this month, /)
})

describe('a plan paid by the month', () => {
  const period = { kind: 'month', paid: true, start: '2027-03-10', end: '2027-04-10', countFrom: '2027-03-10' } as const
  const monthly = (limit: Partial<NonNullable<UsageSummary['limit']>> = {}, rest: Partial<UsageSummary> = {}) =>
    usage({ included: 250_000, left: 0, ...limit }, { plan: 'pro_annual', planTier: 'pro_annual', billing: 'month', period, resetsOn: period.end, renewsOn: period.end, used: 250_000, ...rest })

  it('says the month, the monthly price and the day it renews', () => {
    expect(paysWords(monthly())).toBe('$12 USD a month')
    expect(renewLine(monthly())).toBe('Renews on April 10.')
    expect(limitWords('pro_annual', 'month')).toBe('250,000 views a month')
    expect(resetDay(monthly())).toBe('April 10')
    expect(yearExplained(monthly())).toBe("Your month runs from March 10 to April 9. Views in your plan that you don't use don't carry over.")
    expect(boughtLine(monthly(), 'pro_annual')).toBe('You have 250,000 banner views a month. They start again on April 10. ')
  })

  it('used up: the banner stays on, and the views start again next month', () => {
    const notice = noticeFor(monthly({ status: 'over' }), NOW)!
    expect(notice.title).toBe("This month's views are used up")
    expect(notice.body).toBe('Your banner stays on. Please add views or move up a plan. Your views start again on April 10.')
  })

  it('moving up: what it costs now and by the month, never a yearly price', () => {
    const copy = stepCopy({ kind: 'plan', plan: 'business' }, monthly({ status: 'over' }), NOW)!
    expect(copy.label).toBe('Move up to Business for about $10 now')
    expect(copy.why).toContain('to this month. Then it\'s $24 a month.')
    expect(`${copy.label} ${copy.why}`).not.toMatch(/year|199/)
  })

  it('by the year is as it was', () => {
    const yearly = usage({ included: 3_000_000, left: 1 }, { plan: 'pro_annual', planTier: 'pro_annual', billing: 'year', period: YEAR, resetsOn: YEAR.end })
    expect(paysWords(yearly)).toBe('$99 USD a year')
    expect(paysWords({ ...yearly, ownsLifetime: true })).toBe('$49 USD a year')
    expect(renewLine(yearly)).toBeNull()
    expect(paysWords(usage(null))).toBe('Costs nothing')
  })
})
