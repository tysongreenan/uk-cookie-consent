/**
 * The emails about views and limits. Only words here; lib/usage-job.ts decides who gets
 * which one. Every number comes from the settings or the account's own usage.
 */
import { GRACE_DAYS, PLAN_SETTINGS, TOPUP_USD, formatUsd, formatViews, formatViewsShort, includedViews, type MeteredPlan } from '@/lib/plan-settings'
import type { MonthReport } from '@/lib/monthly-report'
import { footerHtml, footerLines } from '@/lib/email-footer'
import { VIEW_EXPLAINED, overLine } from '@/lib/plan-copy'
import { reportOffLinks } from '@/lib/report-link'
import type { UsageSummary } from '@/lib/plan-usage'
import { nextMonthStart } from '@/lib/usage-math'
import { OFF_MEANS, dayAndYear, endLine, formatCount, limitWords, longDay, noticeFor, resetDay, stepCopy } from '@/lib/usage-copy'

export interface PlanEmail { subject: string; text: string; html: string; headers?: Record<string, string> }

const SITE = 'https://www.cookie-banner.ca'
const statisticsUrl = `${SITE}/dashboard/analytics`
const usageUrl = `${SITE}/dashboard/usage`
/** Opens the payment page for one top-up, after signing in where needed. */
const addUrl = `${usageUrl}?add=1`

/** A person reads these replies and stops the emails: there is no list that does it. */
const UNSUBSCRIBE_LINE = 'Don\'t want emails like this? Reply with "unsubscribe".'
const UNSUBSCRIBE_HEADERS = { 'List-Unsubscribe': '<mailto:support@cookie-banner.ca?subject=unsubscribe>' }

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** `off`: the monthly report's own way to stop. The others are stopped by replying. */
function email(subject: string, name: string | null | undefined, paragraphs: (string | null | undefined)[], button: { label: string; url: string }, off?: { line: string; label: string; url: string }): PlanEmail {
  const lines = [`Hi ${name?.trim().split(/\s+/)[0] || 'there'},`, ...paragraphs.filter((p): p is string => Boolean(p))]
  const p = (text: string) => `<p style="color:#374151;font-size:15px;line-height:1.6;margin:0 0 16px">${escape(text)}</p>`
  return {
    subject,
    text: [...lines, `${button.label}: ${button.url}`, 'Questions? Just reply to this email.', off ? `${off.line} ${off.label}: ${off.url}` : UNSUBSCRIBE_LINE, footerLines().join('\n')].join('\n\n'),
    html: `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;padding:32px 16px">${lines.map(p).join('')}<p style="margin:24px 0"><a href="${button.url}" style="display:inline-block;background:#0E768C;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;font-size:15px">${escape(button.label)}</a></p>${p('Questions? Just reply to this email.')}${off ? `<p style="color:#6b7280;font-size:13px;line-height:1.6;margin:24px 0 0">${escape(off.line)} <a href="${escape(off.url)}" style="color:#6b7280">${escape(off.label)}</a></p>` : `<p style="color:#6b7280;font-size:13px;line-height:1.6;margin:24px 0 0">${escape(UNSUBSCRIBE_LINE)}</p>`}<p style="color:#6b7280;font-size:13px;line-height:1.6;margin:24px 0 0">${footerHtml()}</p></div>`,
    ...(off ? {} : { headers: UNSUBSCRIBE_HEADERS }),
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
  const move = usage.period.paid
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
      `Your banner has used ${usedSoFar(usage)}, and you have no extra views left.`,
      stopsAt
        ? `It keeps running for ${GRACE_DAYS} more days. On ${longDay(stopsAt)} it stops, and it comes back on ${reset}. While it is stopped, ${OFF_MEANS}.`
        : `Your banner stays on. Your views start again on ${reset}, before it would have to stop.`,
      options(usage, plan),
      stopsAt ? 'Add views or move up a plan before then and your banner stays on.' : null,
    ],
    { label: 'Keep your banner on', url: usageUrl },
  )
}

/** A paid plan used up its year or month. The banner stays on; `again` is the short reminder while nothing changes. */
export function yearUsedUpEmail(usage: UsageSummary, name?: string | null, again = false): PlanEmail {
  const plan = usage.plan!
  const views = formatViews(PLAN_SETTINGS[plan].topupViews)
  const period = usage.period.kind
  const step = usage.limit!.next
  const cheaper = !again && step.kind === 'plan' ? stepCopy(step, usage)! : null
  return email(
    again ? 'Reminder: your banner views are used up' : `This ${period}'s banner views are used up`, name,
    [
      `Your banner is still on, and it stays on. ${again ? `Your views for the ${period} are used up` : `It has used ${usedSoFar(usage)}`}, and you have no extra views left.`,
      `Please add views: ${formatUsd(TOPUP_USD)} for ${views}. It's one payment, and they don't expire.`,
      cheaper && `Or ${cheaper.label.charAt(0).toLowerCase()}${cheaper.label.slice(1)}, on your usage page. ${cheaper.why}`,
      period === 'year' ? `Your year of views starts again on ${resetDay(usage)}.` : endLine(usage) ?? `Your views start again on ${resetDay(usage)}, when your plan renews.`,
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
      // Cancelling ends a yearly plan at its renewal, with nothing more to pay (lib/stripe-portal.ts).
      yearlyUsd
        ? "If you don't want this change, you can cancel in Billing before that day, at no cost."
        : "If you don't want this change, you can stop using us at no cost: just take our line of code off your site.",
    ],
    { label: 'See your usage', url: usageUrl },
  )
}

/** "March": the report comes days after the month, so the year goes without saying. */
const monthOnly = (month: string): string => longDay(month).split(' ')[0]

/** "12% more than in February". */
function changeWords(views: number, before: { month: string; views: number }): string {
  const percent = Math.round((views / before.views - 1) * 100)
  const than = `in ${monthOnly(before.month)}`
  if (!percent) return `about the same as ${than}`
  return percent > 0 ? `${formatViews(percent)}% more than ${than}` : `${Math.min(99, -percent)}% fewer than ${than}`
}

/** How the year or billing month is going where there is a total, and this calendar year where there is no limit. */
function yearWords(usage: UsageSummary, report: MonthReport): string | null {
  const { limit, plan } = usage
  if (!limit || !plan) {
    if (!report.soFar) return null
    return `That makes ${report.soFar.about ? 'about ' : ''}${formatCount(report.soFar.views, report.soFar.about)} views ${report.month.slice(5, 7) === '12' ? '' : 'so far '}in ${report.month.slice(0, 4)}.`
  }
  const included = formatViews(limit.included)
  const monthly = usage.period.kind === 'month'
  const whole = monthly ? 'this billing month' : 'the year'
  if (limit.left <= 0) return `Your ${included} views for ${whole} are used up.${PLAN_SETTINGS[plan].whenOver === 'stop' ? '' : ' Your banner stays on.'}`
  if (usage.used >= limit.included) return `Your ${included} views for ${whole} are used up. You're on your extra views now, with ${formatCount(limit.topupLeft, usage.about)} left.`
  if (monthly) return `Your billing month started on ${longDay(usage.period.start)}: ${usage.about ? 'about ' : ''}${formatCount(usage.used, usage.about)} of ${included} views so far. They start again on ${resetDay(usage)}.`
  if (usage.period.start >= nextMonthStart(report.month)) return `A new year of views started on ${longDay(usage.period.start)}: ${included} for the year.`
  const pace = limit.runsOutOn
    ? ` At this pace they run out around ${dayAndYear(limit.runsOutOn)}.`
    : usage.monthlyPace === null ? '' : ` At this pace that's enough until your year starts again on ${resetDay(usage)}.`
  return `Your year so far: ${usage.about ? 'about ' : ''}${formatCount(usage.used, usage.about)} of ${included} views.${pace}`
}

/** Business, at the start of a month: how the month before went. */
export function monthReportEmail(usage: UsageSummary, report: MonthReport, accountId: string, name?: string | null): PlanEmail {
  const month = monthOnly(report.month)
  const { views, before, share, shareBefore } = report
  const about = report.about ? 'about ' : ''
  const banner = usage.banners.length > 1 ? 'Your banners' : 'Your banner'
  const count = (n: number) => `${about}${formatCount(n, report.about)} ${n === 1 ? 'view' : 'views'}`
  const moved = share !== null && shareBefore !== null && share !== shareBefore ? `, ${share > shareBefore ? 'up' : 'down'} from ${shareBefore}%` : ''
  const off = reportOffLinks(accountId)
  const body = views
    ? [
        `${banner} had ${count(views)} in ${month}${before?.views ? `, ${changeWords(views, before)}` : ''}.`,
        share === null ? null : `People accepted ${share}% of the time${moved}.`,
        ...report.banners.map((b) => `${b.name}: ${count(b.views)}, ${b.share}% accepted`),
        report.moreBanners ? `And ${report.moreBanners} more ${report.moreBanners === 1 ? 'banner' : 'banners'}, on your analytics page.` : null,
        yearWords(usage, report),
      ]
    : [
        `${banner} had no views in ${month}.${before?.views ? ` In ${monthOnly(before.month)} there were ${count(before.views)}.` : ''}`,
        `If you didn't expect that, check that our line of code is ${before?.views ? 'still ' : ''}on your site.`,
      ]
  return {
    ...email(
      views ? `${banner} in ${month}: ${count(views)}` : `${banner} had no views in ${month}`, name, body,
      { label: 'See your analytics', url: statisticsUrl },
      { line: "Don't want this each month?", label: 'Turn it off', url: off.page },
    ),
    // Lets Gmail and others show their own "Unsubscribe" button. They send a POST, a link scanner only opens addresses.
    headers: { 'List-Unsubscribe': `<${off.oneClick}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  }
}
