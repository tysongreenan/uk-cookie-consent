/** What the dashboard says about views, limits and what to do next. Numbers come from the settings. */
import { GRACE_DAYS, NOTICE_DAYS, PLAN_SETTINGS, TOPUP_USD, formatUsd, formatViews, includedViews, planLabelFor, priceOf, priceWords, yearlyPriceFor, type BillingPeriod, type MeteredPlan } from '@/lib/plan-settings'
import type { UsageSummary } from '@/lib/plan-usage'
import { addDays } from '@/lib/traffic-spike'
import { overLine, topupLine } from '@/lib/plan-copy'
import { isoDay, moveUp, parseTime, type Fix, type MoveUp, type NextStep } from '@/lib/usage-math'

/** "January 28". Limits run on UTC days, so dates are shown in UTC too. */
export const longDay = (date: string): string =>
  (parseTime(date) ?? new Date()).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })
export const monthName = (month: string): string =>
  (parseTime(month) ?? new Date()).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** "March 5, 2028": a billing year ends in another calendar year. */
export const dayAndYear = (date: string): string => `${longDay(date)}, ${date.slice(0, 4)}`

/** The day views start again: "April 1" on Free, with the year on a yearly total. */
export const resetDay = (usage: UsageSummary): string => (usage.period.kind === 'year' ? dayAndYear(usage.resetsOn) : longDay(usage.resetsOn))

/** "1,000 views a month", "3,000,000 views a year": what a plan's limit is. */
export const limitWords = (plan: MeteredPlan, billing: BillingPeriod | null = 'year'): string =>
  `${formatViews(includedViews(plan, billing ?? 'year'))} views a ${PLAN_SETTINGS[plan].yearlyUsd ? billing ?? 'year' : 'month'}`

/** "$99 USD a year", "$12 USD a month": what this account pays. */
export const paysWords = ({ plan, billing, ownsLifetime }: Pick<UsageSummary, 'plan' | 'billing' | 'ownsLifetime'>): string =>
  plan && billing ? `${formatUsd(billing === 'month' ? priceOf(plan, billing) : yearlyPriceFor(plan, ownsLifetime))} USD a ${billing}` : 'Costs nothing'

/** For a plan paid by the month: when it is billed again. Null on every other plan, and when it won't be. */
export const renewLine = (usage: UsageSummary): string | null => (usage.renewsOn ? `Renews on ${longDay(usage.renewsOn)}.` : null)

/** How much of the billing year is over, in percent. */
export const yearGone = (period: UsageSummary['period'], now: Date = new Date()): number =>
  Math.round(Math.min(1, Math.max(0, (now.getTime() - Date.parse(period.start)) / (Date.parse(period.end) - Date.parse(period.start)))) * 100)

/** Under the views of a paid plan: what the total covers, and why it can differ from the plan's own number. */
export function yearExplained({ period, partYear, limit }: UsageSummary): string {
  if (period.kind === 'month') {
    return `Your month runs from ${longDay(period.start)} to ${longDay(addDays(period.end, -1))}. Views in your plan that you don't use don't carry over.${partYear ? ' The total differs from your plan\'s usual number because you bought views or changed plan partway.' : ''}`
  }
  const late = period.countFrom > period.start
  return [
    late ? `One total for your year. We count from ${dayAndYear(period.countFrom)}.` : `One total for your year, from ${dayAndYear(period.start)}.${limit?.status === 'over' ? '' : ' There is no monthly limit, so a busy month is fine.'}`,
    partYear ? 'It differs from your plan\'s usual number because you bought views or changed plan partway.' : '',
  ].filter(Boolean).join(' ')
}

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
  const isYear = usage.period.kind === 'year'
  const usedUp = `This ${isYear ? 'year' : 'month'}'s views are used up`
  if (plan && usage.fix && (!limit || limit.status === 'fine')) return smallerLimitNotice(usage, plan, usage.fix)
  if (!limit || !plan || limit.status === 'fine') return null
  const reset = resetDay(usage)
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
      return { tone: 'warn', title: usedUp, body: `Your banner stays on. Please add views or move up a plan. Your ${isYear ? 'year of ' : ''}views start${isYear ? 's' : ''} again on ${reset}.` }
    }
    if (limit.stopsAt && limit.stopsAt.slice(0, 10) < resetsOn) {
      return {
        tone: 'urgent',
        title: `Your banner stops on ${longDay(limit.stopsAt)}`,
        body: `${usedUp}. Once the banner stops, ${OFF_MEANS}. Add views or move up before then and it stays on.`,
      }
    }
    const stopsInTime = addDays(isoDay(now), GRACE_DAYS) < resetsOn
    return limit.stopsAt || !stopsInTime
      ? { tone: 'warn', title: usedUp, body: `Your banner stays on, because your views start again on ${reset}.` }
      : { tone: 'warn', title: usedUp, body: `Your banner is still on. We'll email you, and you then have ${GRACE_DAYS} days to add views or move up before it stops.` }
  }
  const total = usage.used + limit.left
  return {
    tone: 'warn',
    title: `You've used ${percentUsed(usage.used, total)}% of your views${isYear ? ' for the year' : ''}`,
    body: limit.runsOutOn
      ? `At this pace they run out around ${isYear ? dayAndYear(limit.runsOutOn) : longDay(limit.runsOutOn)}. They start again on ${reset}.`
      : `At this pace they last until ${reset}, when they start again.`,
  }
}

/** A limit is coming that this pace goes past, for an account from before the new pricing. */
function smallerLimitNotice(usage: UsageSummary, plan: MeteredPlan, { step, topupUsd }: Fix): Notice {
  const pace = usage.monthlyPace === null ? `You've had ${formatCount(usage.usedThisMonth, usage.about)} views this month` : `You're at ${formatPace(usage.monthlyPace)} a month`
  const topups = `about ${formatUsd(topupUsd)} a year`
  const cheapest = step.kind === 'topup'
    ? `${topupLine(plan)}, ${topups} at this pace`
    : `${planLabelFor(step.plan)}, ${formatUsd(PLAN_SETTINGS[step.plan].yearlyUsd)} a year${topupUsd ? ` plus ${topups} in extra views` : ''}`
  return {
    tone: 'warn',
    title: `From ${longDay(usage.limitFrom ?? usage.resetsOn)}, you have ${limitWords(plan)}`,
    body: `${pace}, so they would run out. When they do, ${overLine(plan).replace(/^We/, 'we')} The cheapest fix: ${cheapest}.`,
  }
}

/** What someone has after their paid plan. */
export function afterEndLine(usage: UsageSummary, then: 'free' | 'pro_lifetime'): string {
  if (then !== 'free') return 'Then you keep Pro, with no view limit.'
  const free = PLAN_SETTINGS.free.monthlyViews
  const runsOut = (usage.monthlyPace ?? usage.usedThisMonth) > free
  return `Then you're on Free, with ${formatViews(free)} views a month.${runsOut ? ' At your pace they would run out and the banner would stop.' : ''}`
}

/** What a cancelled plan still gives, and what comes after it. Null while the plan renews. */
export const endLine = (usage: UsageSummary): string | null =>
  usage.ends ? `Your plan ends on ${dayAndYear(usage.ends.on)}, and won't renew. ${afterEndLine(usage, usage.ends.then)}` : null

/** A payment that failed. Null when nothing is owed. */
export const dueLine = (usage: UsageSummary): string | null =>
  usage.paymentDue ? "Your last payment didn't go through. Pay it or change your card in Billing." : null

/** For a plan without a limit today: why, and what comes next. Null when a limit applies. */
export function noLimitLine(usage: UsageSummary): string | null {
  if (usage.limit || !usage.plan) return null
  if (usage.ownsLifetime) return `You have no view limit, because you own Pro for life.${usage.ends ? '' : ` If you cancel the ${usage.billing === 'month' ? 'monthly' : 'yearly'} plan, you go back to that.`}`
  if (usage.limitFrom) {
    return `From ${longDay(usage.limitFrom)}, your plan includes ${limitWords(usage.plan)}. Nothing changes before then.`
  }
  return `You have no view limit today. We'll email you at least ${NOTICE_DAYS} days before one starts.`
}

/** The one thing to suggest. Views can only be added once a limit applies; a plan can be bought before. */
export const stepFor = (usage: UsageSummary): NextStep | null =>
  usage.limit?.next ?? (usage.fix?.step.kind === 'plan' ? usage.fix.step : null)

/** What moving up adds to this year or month and about what it costs today, or null for someone without a paid plan's total. */
export const moveUpFor = (usage: UsageSummary, to: MeteredPlan, now: Date = new Date()): MoveUp | null =>
  usage.plan && usage.limit && usage.period.paid ? moveUp(usage.plan, to, usage.period, isoDay(now), usage.period.kind) : null

/** "adds 1,443,945 views", "about $25": what someone sees before they pay the difference. */
export const moveUpViews = (move: MoveUp, period: BillingPeriod = 'year'): string => `adds ${formatViews(move.views)} views to this ${period}`
export const moveUpPrice = (move: MoveUp): string => (move.usd < 1 ? 'less than $1' : `about ${formatUsd(Math.round(move.usd))}`)

/** After buying or changing a plan: how many views they have now. Nothing for someone without a view limit. */
export function boughtLine(usage: UsageSummary, plan: MeteredPlan): string {
  const { limit, period, partYear } = usage
  if (!limit || !period.paid) return ''
  const whole = formatViews(includedViews(plan, period.kind))
  if (partYear) return `This ${period.kind} now has ${formatViews(limit.included)} banner views in total. From ${resetDay(usage)} it's ${whole} a ${period.kind}. `
  return period.kind === 'year'
    ? `You have ${whole} banner views for your year. It's one total, so a busy month is fine. `
    : `You have ${whole} banner views a month. They start again on ${resetDay(usage)}. `
}

/** The one thing to do next, in words. `period`: how someone who doesn't pay yet would. */
export function stepCopy(step: NextStep, usage: UsageSummary, now: Date = new Date(), period: BillingPeriod = 'year'): { label: string; why: string } | null {
  if (!usage.plan || step.kind === 'none') return null
  if (step.kind === 'plan') {
    const move = moveUpFor(usage, step.plan, now)
    if (move) {
      return {
        label: `Move up to ${PLAN_SETTINGS[step.plan].name} for ${moveUpPrice(move)} now`,
        why: `That ${moveUpViews(move, usage.period.kind)}. Then it's ${priceWords(step.plan, usage.period.kind)}. At your pace that costs no more than buying extra views.`,
      }
    }
    return {
      label: `Move up to ${PLAN_SETTINGS[step.plan].name}, ${priceWords(step.plan, period)}`,
      why: `${usage.monthlyPace === null ? `With ${formatCount(usage.usedThisMonth, usage.about)} views this month` : `At ${formatPace(usage.monthlyPace)} a month`}, ${planLabelFor(step.plan)} costs no more than buying extra views.`,
    }
  }
  const views = PLAN_SETTINGS[usage.plan].topupViews * step.count
  return {
    label: `Add ${formatViews(views)} views for ${formatUsd(TOPUP_USD * step.count)}`,
    why: "One payment, not a subscription. Views you don't use don't expire.",
  }
}
