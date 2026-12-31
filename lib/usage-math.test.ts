import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PLAN_ORDER, PLAN_SETTINGS, TOPUP_USD, includedViews, type MeteredPlan } from './plan-settings'
import { ENDING, billingPeriod, billingYear, cheapestFix, countedDays, dailyPace, limitFor, moveUp, nextMonthStart, nextStep, parseTime, periodFor, planEnd, plansAbove, runsOutOn, statusFor, toYearly } from './usage-math'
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
    expect(limitFor({ planTier: 'free', createdAt: '2026-05-01', limitsApplyFrom: '2027-03-20' }, now)).toEqual({ applies: true, since: '2027-03-20' })
    // An old yearly customer keeps no limit, however new the account row looks, also after moving up.
    for (const planTier of ['pro_annual', 'business', 'business_max']) {
      expect(limitFor({ planTier, createdAt: '2027-03-01', upgradedAt: '2026-08-01' }, now)).toEqual({ applies: false })
    }
    // Starter was never sold without one.
    expect(limitFor({ planTier: 'starter', upgradedAt: '2026-08-01' }, now)).toEqual({ applies: true })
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

  it('judges a year by the last 90 days, once there are two weeks of them', () => {
    expect(dailyPace(days(13, 50), now, 'year')).toBeNull()
    expect(dailyPace(days(14, 50), now, 'year')).toBe(50)
    // One wild week barely moves it.
    expect(dailyPace(days(90, 100).map((d, i) => (i < 7 ? { ...d, views: 1_000 } : d)), now, 'year')).toBe(170)
    expect(dailyPace([...days(90, 50), { date: '2026-12-01', views: 1_000_000 }], now, 'year')).toBe(50)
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
  // The whole of the last day still counts as before the reset.
  expect(runsOutOn(1, 100, new Date('2027-03-31T12:00:00Z'), '2027-04-01')).toBe('2027-03-31')
})

it('runsOutOn: a quiet site on a big plan runs out thousands of years from now, which is not "soon" and not an error', () => {
  expect(runsOutOn(72_000_000, 8.5, now, '2028-03-10')).toBeNull()
  expect(runsOutOn(3_000_000, 1 / 90, now, '2028-03-10')).toBeNull()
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

describe('billingYear', () => {
  it('runs from the day someone bought, whatever year it is', () => {
    expect(billingYear('2027-03-05', '2027-03-05')).toEqual({ start: '2027-03-05', end: '2028-03-05' })
    expect(billingYear('2027-03-05', '2028-03-04')).toEqual({ start: '2027-03-05', end: '2028-03-05' })
    expect(billingYear('2027-03-05', '2028-03-05')).toEqual({ start: '2028-03-05', end: '2029-03-05' })
    expect(billingYear('2027-03-05', '2031-01-01')).toEqual({ start: '2030-03-05', end: '2031-03-05' })
  })

  it('bought on February 29: the 28th in most years, the 29th when there is one', () => {
    expect(billingYear('2028-02-29', '2029-02-27')).toEqual({ start: '2028-02-29', end: '2029-02-28' })
    expect(billingYear('2028-02-29', '2029-02-28')).toEqual({ start: '2029-02-28', end: '2030-02-28' })
    expect(billingYear('2028-02-29', '2032-02-28')).toEqual({ start: '2031-02-28', end: '2032-02-29' })
    expect(billingYear('2028-02-29', '2032-02-29')).toEqual({ start: '2032-02-29', end: '2033-02-28' })
  })

  it('gives every day exactly one year, with no gap between two', () => {
    for (const anchor of ['2027-01-01', '2027-12-31', '2028-02-29', '2028-03-01', '2027-02-28']) {
      let year = billingYear(anchor, anchor)
      for (let day = anchor; day < '2034-01-01'; day = addDays(day, 1)) {
        const now = billingYear(anchor, day)
        expect(day >= now.start && day < now.end, `${anchor} ${day}`).toBe(true)
        if (now.start !== year.start) expect(now.start).toBe(year.end)
        year = now
      }
    }
  })
})

describe('periodFor', () => {
  it('Free: the calendar month, or from the day a paid plan ended', () => {
    const march = { kind: 'month', paid: false, start: '2027-03-01', end: '2027-04-01', countFrom: '2027-03-01' }
    expect(periodFor({ planTier: 'free' }, now)).toEqual(march)
    expect(periodFor({ planTier: 'free', freeFrom: '2027-03-08' }, now)).toEqual({ ...march, start: '2027-03-08', countFrom: '2027-03-08' })
    expect(periodFor({ planTier: 'free', freeFrom: '2027-02-08' }, now)).toEqual(march)
    // The year they once paid for says nothing about Free.
    expect(periodFor({ planTier: 'free', yearAnchor: '2026-09-09', upgradedAt: '2026-09-09' }, now)).toEqual(march)
  })

  it('paid: the billing year by what Stripe said, or else by when they bought', () => {
    const year = { kind: 'year', paid: true, start: '2027-03-05', end: '2028-03-05', countFrom: '2027-03-05' }
    expect(periodFor({ planTier: 'pro_annual', yearAnchor: '2026-03-05', upgradedAt: '2026-01-01' }, now)).toEqual(year)
    expect(periodFor({ planTier: 'pro_annual', upgradedAt: '2026-03-05T23:10:00' }, now)).toEqual(year)
  })

  it('counts only from the day a limit started, and the whole next year', () => {
    const old = { planTier: 'pro_annual', yearAnchor: '2026-09-01' }
    expect(periodFor(old, now, '2027-03-10')).toEqual({ kind: 'year', paid: true, start: '2026-09-01', end: '2027-09-01', countFrom: '2027-03-10' })
    expect(periodFor(old, new Date('2027-09-01T00:00:00Z'), '2027-03-10').countFrom).toBe('2027-09-01')
  })
})

describe('moving up partway through a year', () => {
  const year = { start: '2027-01-01', end: '2028-01-01' }
  const yearly = PLAN_ORDER.filter((plan) => plan !== 'free')

  it('adds the difference for the days that are left, in views and in money', () => {
    const all = moveUp('starter', 'pro_annual', year, '2027-01-01')
    expect(all).toEqual({ views: includedViews('pro_annual') - includedViews('starter'), usd: 50 })
    const lastDay = moveUp('starter', 'pro_annual', year, '2027-12-31')
    expect(lastDay.views).toBe(Math.round(all.views / 365))
    expect(lastDay.usd).toBeCloseTo(50 / 365)
    expect(moveUp('starter', 'pro_annual', year, '2028-01-01').views).toBe(0)
  })

  it('never sells views cheaper late in the year than early', () => {
    for (const from of yearly) for (const to of yearly.slice(yearly.indexOf(from) + 1)) {
      const early = moveUp(from, to, year, '2027-01-01')
      for (const day of ['2027-04-01', '2027-08-15', '2027-12-30']) {
        const late = moveUp(from, to, year, day)
        // Views are whole, so the last day can be off by one.
        expect(Math.abs(late.views - (late.usd * early.views) / early.usd)).toBeLessThan(1)
      }
    }
  })
})

describe('nextStep on a yearly total', () => {
  const year = { start: '2027-01-01', end: '2028-01-01', today: '2027-12-02' }
  const step = (plan: MeteredPlan, left: number, perDay: number, today = year.today, extra = {}) =>
    nextStep({ plan, banners: 1, left, perDay, daysLeft: (Date.parse(year.end) - Date.parse(today)) / 86_400_000, status: left > 0 ? 'near' : 'over', year: { ...year, today }, ...extra })

  it('a year that only just runs out gets one top-up, not a plan at full price a month later', () => {
    expect(step('starter', 0, 330)).toEqual({ kind: 'topup', count: 1 })
    expect(step('pro_annual', 0, 8_000)).toEqual({ kind: 'topup', count: 3 })
  })

  it('says nothing when the views last until the year starts again', () => {
    expect(step('pro_annual', 500_000, 8_000)).toEqual({ kind: 'none' })
  })

  it('moves up when this pace needs the bigger plan next year too', () => {
    expect(step('starter', 0, 5_000)).toEqual({ kind: 'plan', plan: 'pro_annual' })
    expect(step('starter', 0, 5_000, year.today, { ending: true }).kind).toBe('topup')
  })

  it('always names what is cheapest until the end of next year', () => {
    // Worked out here the long way: buy a pack the day views run out, day by day.
    const cost = (plan: MeteredPlan, to: MeteredPlan, left: number, perDay: number, today: string) => {
      const move = plan === to ? { views: 0, usd: 0 } : moveUp(plan, to, year, today)
      let usd = move.usd
      let views = Math.max(0, left) + move.views
      const pack = () => { usd += TOPUP_USD; views += PLAN_SETTINGS[to].topupViews }
      let extra = 0
      if (views <= 0) { pack(); extra = PLAN_SETTINGS[to].topupViews }
      const spend = (days: number) => { views -= perDay * days; while (views < -1e-6) { pack(); extra = PLAN_SETTINGS[to].topupViews } }
      spend((Date.parse(year.end) - Date.parse(today)) / 86_400_000)
      // Only added views carry over.
      views = Math.min(views, extra ? views : 0) + includedViews(to)
      usd += PLAN_SETTINGS[to].yearlyUsd
      spend(365)
      return usd
    }
    for (const plan of ['starter', 'pro_annual', 'business', 'business_max'] as const) {
      for (const today of ['2027-02-01', '2027-07-02', '2027-12-02', '2027-12-30']) {
        for (const times of [0.5, 0.9, 1.1, 1.5, 3, 9]) {
          const perDay = (includedViews(plan) / 365) * times
          const next = step(plan, 0, perDay, today)
          const chosen = next.kind === 'plan' ? next.plan : plan
          const best = Math.min(...[plan, ...plansAbove(plan, 1)].map((to) => cost(plan, to, 0, perDay, today)))
          expect(cost(plan, chosen, 0, perDay, today), `${plan} ${today} x${times}`).toBeCloseTo(best, 5)
        }
      }
    }
  })
})

describe('a billing month', () => {
  it('starts on the same day each month, or the last one of a shorter month', () => {
    const month = (day: string) => billingPeriod('2027-01-31', day, 'month')
    expect(month('2027-01-31')).toEqual({ start: '2027-01-31', end: '2027-02-28' })
    expect(month('2027-02-27')).toEqual({ start: '2027-01-31', end: '2027-02-28' })
    expect(month('2027-02-28')).toEqual({ start: '2027-02-28', end: '2027-03-31' })
    expect(month('2027-03-30')).toEqual({ start: '2027-02-28', end: '2027-03-31' })
    expect(month('2028-02-29')).toEqual({ start: '2028-02-29', end: '2028-03-31' })
    expect(billingPeriod('2027-12-15', '2028-01-14', 'month')).toEqual({ start: '2027-12-15', end: '2028-01-15' })
  })

  it('leaves no day out and counts none twice, for three years from any day', () => {
    for (const anchor of ['2027-01-01', '2027-01-29', '2027-01-30', '2027-08-31', '2028-02-29']) {
      let month = billingPeriod(anchor, anchor, 'month')
      expect(month.start).toBe(anchor)
      for (let i = 0; i < 1100; i++) {
        const day = new Date(Date.parse(anchor) + i * 86_400_000).toISOString().slice(0, 10)
        const now = billingPeriod(anchor, day, 'month')
        expect(now.start <= day && day < now.end).toBe(true)
        if (now.start !== month.start) expect(now.start).toBe(month.end)
        month = now
      }
    }
  })

  it('is what a plan paid by the month counts in', () => {
    const now = new Date('2027-03-15T12:00:00Z')
    expect(periodFor({ planTier: 'starter', billingCycle: 'monthly', yearAnchor: '2027-01-20' }, now)).toEqual({ kind: 'month', paid: true, start: '2027-02-20', end: '2027-03-20', countFrom: '2027-02-20' })
    // Left over on an account that is on Free now.
    expect(periodFor({ planTier: 'free', billingCycle: 'monthly', yearAnchor: '2027-01-20' }, now)).toMatchObject({ paid: false, start: '2027-03-01' })
  })

  it('moving up: the difference in monthly views and money for the days left', () => {
    const april = { start: '2027-04-10', end: '2027-05-10' }
    const { starter, business } = PLAN_SETTINGS
    expect(moveUp('starter', 'business', april, '2027-04-25', 'month')).toEqual({ views: (business.monthlyViews - starter.monthlyViews) / 2, usd: (business.monthlyUsd - starter.monthlyUsd) / 2 })
    // To yearly: the whole year, less half a month.
    expect(toYearly('starter', 'starter', april, '2027-04-25')).toEqual({ views: includedViews('starter'), usd: starter.yearlyUsd - starter.monthlyUsd / 2 })
  })

  it('suggests a plan by what it costs by the month', () => {
    const step = (monthly: number, billing: 'month' | 'year') => nextStep({ plan: 'starter', banners: 1, left: 0, perDay: monthly / 30.4, daysLeft: 15, status: 'over', billing })
    // Pro is $6 a month more, so $72 a year: 14 packs of 25,000. By the year it is $50 more.
    expect(step(35_000, 'month')).toMatchObject({ kind: 'topup' })
    expect(step(45_000, 'month')).toEqual({ kind: 'plan', plan: 'pro_annual' })
  })
})
