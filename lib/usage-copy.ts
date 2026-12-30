/** What the dashboard says about views, limits and what to do next. Numbers come from the settings. */
import { GRACE_DAYS, NOTICE_DAYS, PLAN_SETTINGS, TOPUP_USD, formatUsd, formatViews, planLabelFor } from '@/lib/plan-settings'
import type { UsageSummary } from '@/lib/plan-usage'
import { addDays } from '@/lib/traffic-spike'
import { isoDay, parseTime, type NextStep } from '@/lib/usage-math'

/** "January 28". Limits run on UTC days, so dates are shown in UTC too. */
export const longDay = (date: string): string =>
  (parseTime(date) ?? new Date()).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })
export const monthName = (month: string): string =>
  (parseTime(month) ?? new Date()).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** "about 12,000 views": a pace is a guess, so two digits are enough. */
export const formatPace = (monthly: number): string => `about ${formatViews(Number(monthly.toPrecision(2)))} views`

/** A sampled count is only close, so it isn't written to the last view. */
export const formatCount = (views: number, about: boolean): string => formatViews(about ? Number(views.toPrecision(3)) : views)

/** Never rounds up to 100% while something is left. */
export const percentUsed = (used: number, of: number): number =>
  of <= 0 ? 0 : used >= of ? Math.round((used / of) * 100) : Math.min(99, Math.round((used / of) * 100))

export const OFF_MEANS = "visitors aren't asked for consent, so your site may track them without it"

export interface Notice { tone: 'warn' | 'urgent'; title: string; body: string }

/** The notice for an account that is close to its limit or past it, or null when all is well. */
export function noticeFor(usage: UsageSummary, now: Date = new Date()): Notice | null {
  const { limit, plan, resetsOn } = usage
  if (!limit || !plan || limit.status === 'fine') return null
  const reset = longDay(resetsOn)
  const canStop = PLAN_SETTINGS[plan].whenOver === 'stop'

  if (limit.status === 'stopped') {
    return {
      tone: 'urgent',
      title: 'Your banner is off',
      body: `Your views are used up. Right now ${OFF_MEANS}. Add views or move up and the banner is back within about 10 minutes. If you do nothing it comes back on ${reset}.`,
    }
  }
  if (limit.status === 'over') {
    if (!canStop) {
      return { tone: 'warn', title: "This month's views are used up", body: `Your banner stays on. Please add views or move up a plan. Your views start again on ${reset}.` }
    }
    if (limit.stopsAt && limit.stopsAt.slice(0, 10) < resetsOn) {
      return {
        tone: 'urgent',
        title: `Your banner stops on ${longDay(limit.stopsAt)}`,
        body: `This month's views are used up. Once the banner stops, ${OFF_MEANS}. Add views or move up before then and it stays on.`,
      }
    }
    const stopsInTime = addDays(isoDay(now), GRACE_DAYS) < resetsOn
    return limit.stopsAt || !stopsInTime
      ? { tone: 'warn', title: "This month's views are used up", body: `Your banner stays on, because your views start again on ${reset}.` }
      : { tone: 'warn', title: "This month's views are used up", body: `Your banner is still on. We'll email you, and you then have ${GRACE_DAYS} days to add views or move up before it stops.` }
  }
  const total = usage.used + remaining(usage)
  return {
    tone: 'warn',
    title: `You've used ${percentUsed(usage.used, total)}% of your views`,
    body: limit.runsOutOn
      ? `At this pace they run out around ${longDay(limit.runsOutOn)}. They start again on ${reset}.`
      : `At this pace they last until ${reset}, when they start again.`,
  }
}

/** For a plan without a limit today: why, and what comes next. Null when a limit applies. */
export function noLimitLine(usage: UsageSummary): string | null {
  if (usage.limit || !usage.plan) return null
  if (usage.ownsLifetime) return 'You have no view limit, because you own Pro for life. If you cancel the yearly plan, you go back to that.'
  if (usage.limitFrom) {
    return `From ${longDay(usage.limitFrom)}, your plan includes ${formatViews(PLAN_SETTINGS[usage.plan].monthlyViews)} views a month. Nothing changes before then.`
  }
  return `You have no view limit today. We'll email you at least ${NOTICE_DAYS} days before one starts.`
}

/** Views left this month, top-ups included. */
export function remaining(usage: UsageSummary): number {
  if (!usage.limit) return 0
  return Math.max(0, usage.limit.included - usage.used) + usage.limit.topupLeft
}

/** The one thing to do next, in words. */
export function stepCopy(step: NextStep, usage: UsageSummary): { label: string; why: string } | null {
  if (!usage.plan || step.kind === 'none') return null
  if (step.kind === 'plan') {
    const { yearlyUsd } = PLAN_SETTINGS[step.plan]
    return {
      label: `Move up to ${PLAN_SETTINGS[step.plan].name}, ${formatUsd(yearlyUsd)} a year`,
      why: `At ${formatPace(usage.monthlyPace ?? 0)} a month, ${planLabelFor(step.plan)} costs less than topping up.`,
    }
  }
  const views = PLAN_SETTINGS[usage.plan].topupViews * step.count
  return {
    label: `Add ${formatViews(views)} views for ${formatUsd(TOPUP_USD * step.count)}`,
    why: "One payment, not a subscription. Views you don't use don't expire.",
  }
}
