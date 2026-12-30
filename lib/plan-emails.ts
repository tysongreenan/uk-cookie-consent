/**
 * The emails about views and limits. Only words here; lib/usage-job.ts decides who gets
 * which one. Every number comes from the settings or the account's own usage.
 */
import { GRACE_DAYS, PLAN_SETTINGS, TOPUP_USD, formatUsd, formatViews, formatViewsShort, includedViews, type MeteredPlan } from '@/lib/plan-settings'
import { VIEW_EXPLAINED, overLine } from '@/lib/plan-copy'
import type { UsageSummary } from '@/lib/plan-usage'
import { OFF_MEANS, formatCount, limitWords, longDay, noticeFor, resetDay, stepCopy } from '@/lib/usage-copy'

export interface PlanEmail { subject: string; text: string; html: string }

const SITE = 'https://www.cookie-banner.ca'
const usageUrl = `${SITE}/dashboard/usage`
/** Opens the payment page for one top-up, after signing in where needed. */
const addUrl = `${usageUrl}?add=1`

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function email(subject: string, name: string | null | undefined, paragraphs: (string | null | undefined)[], button: { label: string; url: string }): PlanEmail {
  const lines = [`Hi ${name?.trim().split(/\s+/)[0] || 'there'},`, ...paragraphs.filter((p): p is string => Boolean(p))]
  const p = (text: string) => `<p style="color:#374151;font-size:15px;line-height:1.6;margin:0 0 16px">${escape(text)}</p>`
  return {
    subject,
    text: [...lines, `${button.label}: ${button.url}`, 'Questions? Just reply to this email.', 'cookie-banner.ca'].join('\n\n'),
    html: `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;padding:32px 16px">${lines.map(p).join('')}<p style="margin:24px 0"><a href="${button.url}" style="display:inline-block;background:#0E768C;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;font-size:15px">${escape(button.label)}</a></p>${p('Questions? Just reply to this email.')}<p style="color:#6b7280;font-size:13px;margin:24px 0 0">cookie-banner.ca</p></div>`,
  }
}

const usedSoFar = (usage: UsageSummary) =>
  `${usage.about ? 'about ' : ''}${formatCount(usage.used, usage.about)} of your ${formatViews(usage.limit!.included)} ${usage.period.kind === 'year' ? 'views for the year' : 'monthly views'}`

/** The ways on, starting with the one that costs least at this pace. */
function options(usage: UsageSummary, plan: MeteredPlan): string {
  const topup = `${formatUsd(TOPUP_USD)} adds ${formatViews(PLAN_SETTINGS[plan].topupViews)} views. It's one payment, and they don't expire.`
  const step = usage.limit!.next
  if (step.kind !== 'plan') return topup
  const copy = stepCopy(step, usage)!
  const move = usage.period.kind === 'year'
    ? `You can ${copy.label.charAt(0).toLowerCase()}${copy.label.slice(1)}. ${copy.why}`
    : `${copy.why} It's ${formatUsd(PLAN_SETTINGS[step.plan].yearlyUsd)} a year.`
  return `${move} Or stay on ${PLAN_SETTINGS[plan].name}: ${topup}`
}

/** About to run out. */
export function nearEmail(usage: UsageSummary, name?: string | null): PlanEmail {
  const plan = usage.plan!
  const notice = noticeFor(usage)!
  return email(
    notice.title, name,
    [
      `Your banner has used ${usedSoFar(usage)}. ${notice.body}`,
      `If they run out, ${overLine(plan).replace(/^We/, 'we')}`,
      options(usage, plan),
      VIEW_EXPLAINED,
    ],
    { label: 'See your usage', url: usageUrl },
  )
}

/** Used up, on a plan whose banner stops. `stopsAt` is set only when that is before the views start again. */
export function usedUpEmail(usage: UsageSummary, stopsAt: string | null, name?: string | null): PlanEmail {
  const plan = usage.plan!
  const reset = resetDay(usage)
  const period = usage.period.kind
  return email(
    stopsAt ? `Your cookie banner stops on ${longDay(stopsAt)}` : `This ${period}'s banner views are used up`, name,
    [
      `Your banner has used ${usedSoFar(usage)}, and you have no added views left.`,
      stopsAt
        ? `It keeps running for ${GRACE_DAYS} more days. On ${longDay(stopsAt)} it stops, and it comes back on ${reset}. While it is stopped, ${OFF_MEANS}.`
        : `Your banner stays on. Your views start again on ${reset}, before it would have to stop.`,
      options(usage, plan),
      stopsAt ? 'Add views or move up a plan before then and your banner stays on.' : null,
    ],
    { label: 'Keep your banner on', url: usageUrl },
  )
}

/** A paid plan used up its year. The banner stays on; `again` is the short reminder while nothing changes. */
export function yearUsedUpEmail(usage: UsageSummary, name?: string | null, again = false): PlanEmail {
  const plan = usage.plan!
  const views = formatViews(PLAN_SETTINGS[plan].topupViews)
  const step = usage.limit!.next
  const cheaper = !again && step.kind === 'plan' ? stepCopy(step, usage)! : null
  return email(
    again ? 'Reminder: your banner views are used up' : "This year's banner views are used up", name,
    [
      `Your banner is still on, and it stays on. ${again ? 'Your views for the year are used up' : `It has used ${usedSoFar(usage)}`}, and your balance of added views is empty.`,
      `Please add views to your balance: ${formatUsd(TOPUP_USD)} for ${views}. It's one payment, and they don't expire.`,
      cheaper && `Or ${cheaper.label.charAt(0).toLowerCase()}${cheaper.label.slice(1)}, on your usage page. ${cheaper.why}`,
      `Your year of views starts again on ${resetDay(usage)}.`,
    ],
    { label: `Add ${views} views for ${formatUsd(TOPUP_USD)}`, url: addUrl },
  )
}

/** The banner is off now. */
export function stoppedEmail(usage: UsageSummary, name?: string | null): PlanEmail {
  return email(
    'Your cookie banner is off', name,
    [
      `Your views are used up, so your banner has stopped. Right now ${OFF_MEANS}.`,
      `Add views or move up a plan and the banner is back within about 10 minutes. ${options(usage, usage.plan!)}`,
      `If you do nothing, it comes back on ${resetDay(usage)}. If you'd rather stop using it, take our line of code off your site.`,
    ],
    { label: 'Turn your banner back on', url: usageUrl },
  )
}

/** To accounts from before the new pricing: a limit starts on this day. `views`: this month so far on Free, the last 12 months on a paid plan. */
export function limitsStartEmail(plan: MeteredPlan, from: string, views: number, name?: string | null): PlanEmail {
  const { monthlyViews, yearlyUsd } = PLAN_SETTINGS[plan]
  const day = `${longDay(from)}, ${from.slice(0, 4)}`
  const over = views > includedViews(plan)
  const had = `Your banner had about ${formatCount(views, true)} views ${yearlyUsd ? 'in the last 12 months' : 'so far this month'}`
  return email(
    `Your ${PLAN_SETTINGS[plan].name} plan gets a view limit on ${longDay(from)}`, name,
    [
      `From ${day}, the ${PLAN_SETTINGS[plan].name} plan includes ${limitWords(plan).replace('views', 'banner views')}. ${yearlyUsd ? `That's one total for your year, ${formatViewsShort(monthlyViews)} a month on average, so a busy month is fine. Views from before that day don't count. ` : ''}Nothing changes before then${yearlyUsd ? ', and your price stays the same' : ''}.`,
      VIEW_EXPLAINED,
      over
        ? `${had}, so you would go over. You can add views (${formatUsd(TOPUP_USD)} for ${formatViews(PLAN_SETTINGS[plan].topupViews)}) or move to a bigger plan.`
        : `${had}.`,
      `If your views run out, ${overLine(plan).replace(/^We/, 'we')}`,
    ],
    { label: 'See your usage', url: usageUrl },
  )
}
