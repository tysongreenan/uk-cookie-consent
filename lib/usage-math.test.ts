import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PLAN_SETTINGS } from './plan-settings'
import { ENDING, cheapestFix, countedDays, dailyPace, limitFor, nextMonthStart, nextStep, parseTime, planEnd, plansAbove, runsOutOn, statusFor } from './usage-math'
import { addDays } from './traffic-spike'

const now = new Date('2027-03-20T12:00:00Z')
beforeEach(() => vi.stubEnv('NEW_PRICING_FROM', '2027-02-10'))
afterEach(() => vi.unstubAllEnvs())

describe('limitFor', () => {
  it('never limits lifetime or custom plans', () => {
    for (const planTier of ['pro_lifetime', 'pro', 'enterprise', 'something_new']) {
      expect(limitFor({ planTier, createdAt: '2027-03-01', upgradedAt: '2027-03-01', limitsApplyFrom: '2027-03-01' }, now), planTier).toEqual({ applies: false })
    }
  })

  it('limits nobody while the switch is off', () => {
    vi.stubEnv('NEW_PRICING_FROM', '')
    expect(limitFor({ planTier: 'free', createdAt: '2027-03-01' }, now)).toEqual({ applies: false })
  })

  it('limits new accounts at once and older ones only after their notice', () => {
    expect(limitFor({ planTier: 'free', createdAt: '2027-02-10T00:00:00' }, now)).toEqual({ applies: true })
    expect(limitFor({ planTier: 'free', createdAt: '2027-02-09T23:59:59' }, now)).toEqual({ applies: false })
    expect(limitFor({ planTier: 'free', createdAt: '2026-05-01', limitsApplyFrom: '2027-04-01' }, now)).toEqual({ applies: false, from: '2027-04-01' })
    expect(limitFor({ planTier: 'free', createdAt: '2026-05-01', limitsApplyFrom: '2027-03-20' }, now)).toEqual({ applies: true })
    // An old yearly customer keeps no limit, however new the account row looks.
    expect(limitFor({ planTier: 'pro_annual', createdAt: '2027-03-01', upgradedAt: '2026-08-01' }, now)).toEqual({ applies: false })
  })

  it('treats a missing date as an old account', () => {
    expect(limitFor({ planTier: 'free' }, now)).toEqual({ applies: false })
    expect(limitFor({ planTier: 'pro_annual', upgradedAt: null }, now)).toEqual({ applies: false })
  })
})

describe('countedDays', () => {
  const normal = Array.from({ length: 30 }, (_, i) => ({ date: addDays('2027-02-10', i), views: 100, choices: 40 }))
  const withDay = (views: number, choices: number) => countedDays([...normal, { date: '2027-03-12', views, choices }], 10_000).at(-1)!.views

  it('counts a bot flood as a normal day', () => expect(withDay(50_000, 40)).toBe(100))
  it('counts a real busy day in full', () => expect(withDay(50_000, 20_000)).toBe(50_000))
  it('leaves ordinary days alone', () => expect(withDay(160, 40)).toBe(160))
})

describe('dailyPace', () => {
  const days = (n: number, views: number) => Array.from({ length: n }, (_, i) => ({ date: addDays('2027-03-20', -1 - i), views }))

  it('needs three finished days', () => {
    expect(dailyPace([], now)).toBeNull()
    expect(dailyPace(days(2, 50), now)).toBeNull()
    expect(dailyPace(days(3, 50), now)).toBe(50)
  })

  it('leaves out today and anything older than two weeks', () => {
    expect(dailyPace([...days(30, 50), { date: '2027-03-20', views: 9_000 }], now)).toBe(50)
  })

  it('counts days without views as zero', () => {
    expect(dailyPace([{ date: '2027-03-10', views: 100 }], now)).toBe(10)
  })
})

it('runsOutOn only names a day before the reset', () => {
  expect(runsOutOn(500, 100, now, '2027-04-01')).toBe('2027-03-25')
  expect(runsOutOn(5_000, 100, now, '2027-04-01')).toBeNull()
  expect(runsOutOn(0, 100, now, '2027-04-01')).toBeNull()
  expect(runsOutOn(500, null, now, '2027-04-01')).toBeNull()
})

it('statusFor', () => {
  const at = (used: number, stopsAt: string | null = null) => statusFor({ used, available: 1_000, stopsAt }, now)
  expect(at(100)).toBe('fine')
  expect(at(999)).toBe('near')
  expect(at(1_000)).toBe('over')
  expect(at(1_000, '2027-03-21T00:00:00')).toBe('over')
  expect(at(1_000, '2027-03-20T12:00:00')).toBe('stopped')
})

describe('nextStep', () => {
  const base = { banners: 1, daysLeft: 11, status: 'near' as const }

  it('suggests nothing while views last', () => {
    expect(nextStep({ ...base, plan: 'free', status: 'fine', left: 900, perDay: 10 })).toEqual({ kind: 'none' })
    expect(nextStep({ ...base, plan: 'free', left: 200, perDay: 10 })).toEqual({ kind: 'none' })
  })

  it('suggests enough top-ups to reach the 1st', () => {
    expect(nextStep({ ...base, plan: 'free', status: 'over', left: 0, perDay: 40 })).toEqual({ kind: 'topup', count: 1 })
    expect(nextStep({ ...base, plan: 'free', status: 'over', left: 0, perDay: null })).toEqual({ kind: 'topup', count: 1 })
  })

  it('suggests a bigger plan when topping up would cost more', () => {
    expect(nextStep({ ...base, plan: 'starter', status: 'over', left: 0, perDay: 1_300 })).toEqual({ kind: 'plan', plan: 'pro_annual' })
  })

  it('never suggests a plan with too few banners', () => {
    expect(plansAbove('free', 3)).toEqual(['pro_annual', 'business', 'business_max'])
    expect(plansAbove('business_max', 1)).toEqual([])
  })

  it('tops up on the biggest plan', () => {
    const { topupViews } = PLAN_SETTINGS.business_max
    expect(nextStep({ ...base, plan: 'business_max', status: 'over', left: 0, perDay: (topupViews * 1.5) / 11 })).toEqual({ kind: 'topup', count: 2 })
  })
})

it('dates', () => {
  expect(nextMonthStart('2026-12-01')).toBe('2027-01-01')
  // The database keeps UTC without saying so.
  expect(parseTime('2027-03-20T12:00:00')).toEqual(now)
  expect(parseTime('nonsense')).toBeNull()
})

it.each(['pro_annual', 'business', 'business_max'])('paying yearly for %s on top of a lifetime purchase never brings a limit', (planTier) => {
  const yearly = { planTier, createdAt: '2027-03-01', upgradedAt: '2027-03-01' }
  expect(limitFor(yearly, new Date('2027-03-20T00:00:00Z')).applies).toBe(true)
  expect(limitFor({ ...yearly, stripePaymentIntentId: 'pi_1' }, new Date('2027-03-20T00:00:00Z'))).toEqual({ applies: false })
  expect(limitFor({ ...yearly, loyaltyUpgradeEligible: true }, new Date('2027-03-20T00:00:00Z'))).toEqual({ applies: false })
})

describe('cheapestFix', () => {
  it('compares a year of top-ups with a bigger plan', () => {
    expect(cheapestFix('free', 1, 900)).toBeNull()
    expect(cheapestFix('free', 1, 4_200)).toEqual({ step: { kind: 'topup', count: 1 }, topupUsd: 20 })
    expect(cheapestFix('free', 1, 9_600)).toEqual({ step: { kind: 'plan', plan: 'starter' }, topupUsd: 0 })
    expect(cheapestFix('pro_annual', 4, 410_000)).toEqual({ step: { kind: 'plan', plan: 'business' }, topupUsd: 0 })
  })

  it('never points at a plan with too few banners', () => {
    expect(cheapestFix('free', 3, 12_000)!.step).toEqual({ kind: 'topup', count: 1 })
    expect(cheapestFix('free', 3, 40_000)!.step).toEqual({ kind: 'plan', plan: 'pro_annual' })
  })
})

it('a plan that is set to end gets views offered, not a plan it cannot buy', () => {
  const over = { plan: 'starter' as const, banners: 1, daysLeft: 11, status: 'over' as const, left: 0, perDay: 1_300 }
  expect(nextStep(over).kind).toBe('plan')
  expect(nextStep({ ...over, ending: true })).toEqual({ kind: 'topup', count: 1 })
})

it('planEnd', () => {
  const cancelled = { planTier: 'pro_annual', upgradedAt: '2027-03-01', subscriptionStatus: ENDING, subscriptionEndsAt: '2028-03-01T10:00:00' }
  expect(planEnd(cancelled, now)).toEqual({ on: '2028-03-01', then: 'free' })
  expect(planEnd({ ...cancelled, subscriptionStatus: 'active' }, now)).toBeNull()
  expect(planEnd({ ...cancelled, planTier: 'free' }, now)).toBeNull()
  // Sold before the new pricing, or on top of a lifetime purchase: they keep Pro.
  expect(planEnd({ ...cancelled, upgradedAt: '2026-08-01' }, now)!.then).toBe('pro_lifetime')
  expect(planEnd({ ...cancelled, planTier: 'business', stripePaymentIntentId: 'pi_1' }, now)!.then).toBe('pro_lifetime')
  expect(planEnd({ ...cancelled, planTier: 'starter' }, now)!.then).toBe('free')
})
