/**
 * The hourly look at everyone's views (app/api/cron/plan-usage): writes down what a
 * month or a billing year used, sends the emails, and sets the day a free banner stops.
 * Free is looked at every hour, because it can stop. Paid plans don't stop, so once a day is
 * enough, and it keeps the database quiet. At the start
 * of a month it also sends Business its report (lib/monthly-report.ts), after everything else.
 * Very last comes the traffic check for new free accounts (lib/traffic-check.ts), off by its own switch.
 *
 * It errs on the side of keeping banners on. A stop day is written only after the email
 * about it was sent, so a job that fails, or an email that doesn't leave, stops nothing.
 * Running twice at once is safe: settling gives the same answer, and each email is
 * claimed in the database first.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { notifyAdmins } from '@/lib/admin-email'
import { sendEmail } from '@/lib/email'
import { viewMonth } from '@/lib/free-views'
import { limitsStartEmail, nearEmail, stoppedEmail, usedUpEmail, yearUsedUpEmail, type PlanEmail } from '@/lib/plan-emails'
import { reportsDue, sendMonthReport } from '@/lib/monthly-report'
import { once, sentAt } from '@/lib/plan-notices'
import { checkedLately, sendTrafficCheck, trafficChecksDue } from '@/lib/traffic-check'
import { GRACE_DAYS, NOTICE_DAYS, PLAN_SETTINGS, WARN_AT, YEARLY_PLANS, formatViews, isBusiness, newPricingOn, planLabelFor, type MeteredPlan } from '@/lib/plan-settings'
import { allRows, loadUsage, refreshBanners, settleAccount, type SettledPeriod, type UsageSummary } from '@/lib/plan-usage'
import { ENDING, isoDay, limitFor, nextMonthStart, parseTime } from '@/lib/usage-math'

type Db = Pick<SupabaseClient, 'from' | 'rpc'>

/** Leave the rest for next hour after this long: the route may run 60 seconds. */
const STOP_STARTING_MS = 40_000
const AT_ONCE = 5
/** So that turning the new pricing on doesn't send hundreds of emails in one go. */
export const MAX_LIMIT_NOTICES = 40
/** The rest comes next hour: our email plan has a daily maximum, and the notices above matter more. */
export const MAX_TRAFFIC_CHECKS = 5
/** How long before a renewal existing yearly customers hear about their limit. */
const RENEWAL_NOTICE_DAYS = 45
/** While a paid plan stays over, it hears about it again after this many days. */
const REMIND_AGAIN_DAYS = 30
/**
 * Paid by the month, the views start again every month, and a busy site would get the same
 * two emails every time. So each goes out at most once in this many days, unless they bought
 * views or changed plan in between. The dashboard shows both warnings every month.
 */
const MONTHLY_QUIET_DAYS = 90

const DAY_MS = 86_400_000

/** A row of accounts_with_views (supabase/migrations/20261230000004_accounts_with_views.sql). */
export interface AccountRow {
  account_id: string; views: number; plan_tier: string | null; email: string | null; name: string | null
  created_at: string | null; upgraded_at: string | null; subscription_ends_at: string | null
  has_subscription: boolean; owns_lifetime: boolean; limits_apply_from: string | null; last_settled: string | null
}

/**
 * The day a limit starts for an account from before the new pricing, if its notice should
 * go out now. Free: the first of a month, at least NOTICE_DAYS away. Yearly: the day the
 * plan renews, so they start with a whole year's total. Views before it never count.
 */
export function limitStartFor(row: AccountRow, now: Date): string | null {
  const tier = row.plan_tier || 'free'
  // Without an address there is no telling them, and so no limit.
  if (!row.email || row.limits_apply_from || (row.owns_lifetime && tier !== 'free')) return null
  if (limited(row, now)) return null
  // A limit starts at midnight, so today only counts as a day of notice when it is a whole one.
  const earliest = isoDay(new Date(Math.ceil(now.getTime() / DAY_MS + NOTICE_DAYS) * DAY_MS))
  if (tier === 'free') {
    // Small sites never reach a limit, so there is nothing to tell them.
    if (row.views < PLAN_SETTINGS.free.monthlyViews * WARN_AT) return null
    return firstOfMonthFrom(earliest)
  }
  // An older yearly customer may have moved up since; Starter always has a limit.
  if (!(tier === 'pro_annual' || isBusiness(tier)) || !row.has_subscription) return null
  const renews = parseTime(row.subscription_ends_at)
  if (!renews) return null
  const day = isoDay(renews)
  return day >= earliest && day <= isoDay(new Date(now.getTime() + RENEWAL_NOTICE_DAYS * DAY_MS)) ? day : null
}

const limited = (row: AccountRow, now: Date): boolean => limitFor({
  planTier: row.plan_tier || 'free', createdAt: row.created_at, upgradedAt: row.upgraded_at, limitsApplyFrom: row.limits_apply_from,
  loyaltyUpgradeEligible: row.owns_lifetime,
}, now).applies

const firstOfMonthFrom = (day: string): string => (day.endsWith('-01') ? day : nextMonthStart(`${day.slice(0, 7)}-01`))

export interface JobResult { checked: number; sent: number; failed: number; left: number }

export async function runUsageJob(supabase: Db, now: Date = new Date()): Promise<JobResult> {
  const result: JobResult = { checked: 0, sent: 0, failed: 0, left: 0 }
  if (!newPricingOn(now)) return result
  const started = performance.now()
  const month = viewMonth(now)
  const accounts = async (of: string) =>
    (await allRows<AccountRow>((a, b) => supabase.rpc('accounts_with_views', { p_month: of }).order('account_id').range(a, b)))
      .map((row) => ({ ...row, views: Number(row.views) }))
      // Whoever was looked at longest ago goes first, so a run that is cut short never skips the same people.
      .sort((a, b) => (a.last_settled || '').localeCompare(b.last_settled || ''))

  // Cancelled: the plan ends instead of renewing, so there is no limit to announce.
  const ending = new Set((await allRows<{ id: string }>((a, b) =>
    supabase.from('User').select('id').in('planTier', YEARLY_PLANS).eq('subscriptionStatus', ENDING).order('id').range(a, b))).map((row) => row.id))

  let limitNotices = 0
  const jobs: (() => Promise<void>)[] = []
  // On the 1st, last month gets its final count: its last hour came in after the last run.
  if (now.getUTCDate() === 1) {
    const last = new Date(Date.parse(month) - 1)
    for (const row of await accounts(viewMonth(last))) if (closeOnFree(row)) jobs.push(async () => void (await settleAccount(supabase, row.account_id, now, last)))
  }
  const rows = await accounts(month)
  // Nobody gets two emails about views in a day. A notice that waits only keeps a banner on longer.
  const waits = await checkedLately(supabase, now).catch((error) => {
    result.failed++
    console.error('[PLAN USAGE] traffic checks:', error instanceof Error ? error.message : error)
    return null
  })
  for (const row of rows) {
    if (waits?.has(row.account_id)) continue
    const start = ending.has(row.account_id) ? null : limitStartFor(row, now)
    if (start && limitNotices < MAX_LIMIT_NOTICES) {
      limitNotices++
      jobs.push(async () => { result.sent += await tellLimitStarts(supabase, row, start, now) })
    } else if (closeOnFree(row) || paidAndDue(row, now)) {
      jobs.push(async () => { result.sent += await checkAccount(supabase, row, now) })
    }
  }

  // Last, so a report never holds up a notice, and trouble finding out who gets one stops nothing else.
  const reports = await reportsDue(supabase, now).catch((error) => {
    result.failed++
    console.error('[PLAN USAGE] monthly reports:', error instanceof Error ? error.message : error)
    return []
  })
  for (const account of reports) jobs.push(async () => { result.sent += await sendMonthReport(supabase, account, now) })

  const work = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      if (performance.now() - started > STOP_STARTING_MS) {
        result.left += 1 + jobs.splice(0).length
        return
      }
      result.checked++
      await job().catch((error) => {
        result.failed++
        console.error('[PLAN USAGE]', error instanceof Error ? error.message : error)
      })
    }
  }
  const workAll = () => Promise.all(Array.from({ length: AT_ONCE }, work))
  await workAll()

  // After all notices have left, so that this one can see who heard from us today.
  const checks = !waits || result.left ? [] : await trafficChecksDue(supabase, rows, now).catch((error) => {
    result.failed++
    console.error('[PLAN USAGE] traffic checks:', error instanceof Error ? error.message : error)
    return []
  })
  let trafficChecks = 0
  for (const row of checks) jobs.push(async () => {
    if (trafficChecks >= MAX_TRAFFIC_CHECKS) return
    trafficChecks++
    let sent = 0
    try {
      sent = await sendTrafficCheck(supabase, row, now)
    } finally {
      // One that can't be delivered must not keep the others waiting.
      if (!sent) trafficChecks--
    }
    result.sent += sent
  })
  await workAll()
  return result
}

/** On Free and near the month's views, or past them. Everyone else on Free has nothing to work out. */
const closeOnFree = (row: AccountRow): boolean =>
  (row.plan_tier || 'free') === 'free' && row.views >= PLAN_SETTINGS.free.monthlyViews * WARN_AT

/** On a paid plan with a limit, and not looked at yet today. */
const paidAndDue = (row: AccountRow, now: Date): boolean =>
  YEARLY_PLANS.includes(row.plan_tier as MeteredPlan) && limited(row, now) && isoDay(parseTime(row.last_settled) ?? new Date(0)) < isoDay(now)

async function checkAccount(supabase: Db, row: AccountRow, now: Date): Promise<number> {
  const id = row.account_id
  const settled = await settleAccount(supabase, id, now)
  if (!settled) return 0
  // First look since a billing year or month started: the one before gets its final count.
  const lookedAt = parseTime(row.last_settled)
  if (settled.kind === 'year' && lookedAt && isoDay(lookedAt) < settled.starts_on) {
    await settleAccount(supabase, id, now, new Date(Date.parse(settled.starts_on) - 1))
  }
  if (settled.views < settled.allowance * WARN_AT) return 0
  const usage = await loadUsage(supabase, id, now)
  if (!usage.limit || !usage.plan || usage.limit.status === 'fine') return 0
  // After a top-up or a move to another plan, running low again is news again.
  const period = `${settled.starts_on}/${settled.allowance}/${usage.topups[0]?.date ?? 'none'}`
  const { status } = usage.limit

  if (usage.billing === 'month') {
    const sameNews = `${settled.plan_views}/${usage.topups[0]?.date ?? 'none'}`
    const key = `${settled.starts_on}/${sameNews}`
    if (status === 'near') {
      // Hearing "used up" last month says more than "nearly" does now.
      if (await heardLately(supabase, id, ['near', 'used-up'], sameNews, now)) return 0
      return once(supabase, id, 'near', key, () => mail(row, nearEmail(usage, row.name)))
    }
    if (!settled.ran_out_at || (await heardLately(supabase, id, ['used-up'], sameNews, now))) return 0
    const { plan } = usage
    return once(supabase, id, 'used-up', key, () => mail(row, yearUsedUpEmail(usage, row.name)), () => tellUs(row, plan, usage))
  }

  // Buying a pack early is no reason to hear the same thing twice.
  const onBalance = usage.used >= usage.limit.included
  if (status === 'near') return once(supabase, id, 'near', settled.kind === 'month' || onBalance ? period : `${settled.starts_on}/${settled.allowance}`, () => mail(row, nearEmail(usage, row.name)))
  if (status === 'stopped') {
    return once(supabase, id, 'stopped', `${period}/${usage.limit.stopsAt?.slice(0, 10)}`, async () => {
      await refreshBanners(supabase, id)
      return mail(row, stoppedEmail(usage, row.name))
    })
  }
  // Counted a moment apart; next hour the two agree.
  if (!settled.ran_out_at) return 0
  const plan = usage.plan
  if (PLAN_SETTINGS[plan].whenOver !== 'stop') {
    const last = await lastReminder(supabase, id, period)
    if (last && now.getTime() - last.getTime() < REMIND_AGAIN_DAYS * DAY_MS) return 0
    return once(supabase, id, 'used-up', `${period}/${isoDay(now)}`, () => mail(row, yearUsedUpEmail(usage, row.name, last !== null)),
      () => (last ? Promise.resolve() : tellUs(row, plan, usage)))
  }
  // A corrected count can take an account back under its limit and its stop day with it. Going
  // over again on a later day is a new notice with a new week, or the stop would never return.
  const usedUp = `${period}/${settled.ran_out_at.slice(0, 10)}`
  if (settled.stops_at) return 0
  const stopFrom = (sent: Date) => new Date(sent.getTime() + GRACE_DAYS * DAY_MS)
  const inTime = (stop: Date) => isoDay(stop) < usage.resetsOn
  const sent = await once(supabase, id, 'used-up', usedUp, () => mail(row, usedUpEmail(usage, inTime(stopFrom(now)) ? stopFrom(now).toISOString() : null, row.name)))
  const told = sent ? now : await sentAt(supabase, id, 'used-up', usedUp)
  if (told && inTime(stopFrom(told))) await setStop(supabase, settled, stopFrom(told))
  return sent
}

/** When this account last heard that its year is used up, since the last top-up, move or renewal. */
async function lastReminder(supabase: Db, account_id: string, period: string): Promise<Date | null> {
  const { data, error } = await supabase.from('plan_notices').select('period, sent_at').eq('account_id', account_id).eq('kind', 'used-up').not('sent_at', 'is', null)
  if (error) throw new Error(error.message)
  const sent = (data || []).filter((n) => String(n.period).startsWith(`${period}/`)).map((n) => String(n.sent_at)).sort()
  return parseTime(sent[sent.length - 1])
}

/** Did an account that pays by the month get one of these emails lately, with the plan and extra views it has now? */
async function heardLately(supabase: Db, account_id: string, kinds: string[], sameNews: string, now: Date): Promise<boolean> {
  const { data, error } = await supabase.from('plan_notices').select('period, sent_at').eq('account_id', account_id).in('kind', kinds)
    .gte('sent_at', new Date(now.getTime() - MONTHLY_QUIET_DAYS * DAY_MS).toISOString())
  if (error) throw new Error(error.message)
  // The period of a notice is the day the month started, a slash, and this.
  return (data || []).some((n) => n.sent_at && String(n.period).slice(11) === sameNews)
}

/** Only while it is still used up, and never moves a day that was already set. */
async function setStop(supabase: Db, settled: SettledPeriod, stopsAt: Date): Promise<void> {
  const { error } = await supabase
    .from('view_periods')
    .update({ stops_at: stopsAt.toISOString() })
    .eq('account_id', settled.account_id).eq('kind', settled.kind).eq('starts_on', settled.starts_on)
    .is('stops_at', null).not('ran_out_at', 'is', null)
  if (error) throw new Error(error.message)
}

/** Paid plans over their limit are Tyson's to talk to; nothing is charged or turned off. */
async function tellUs(row: AccountRow, plan: MeteredPlan, usage: UsageSummary): Promise<void> {
  await notifyAdmins(
    `cookie-banner.ca: ${row.email} used up their ${PLAN_SETTINGS[plan].name} views`,
    `${row.email} is on ${planLabelFor(plan)} and has had ${formatViews(usage.used)} views this billing ${usage.period.kind}, more than the ${formatViews(usage.limit!.included)} included. The ${usage.period.kind} starts again on ${usage.resetsOn}.\n\nTheir banner stays on. They got an email asking them to add views or move up.`,
  )
}

async function tellLimitStarts(supabase: Db, row: AccountRow, from: string, now: Date): Promise<number> {
  const id = row.account_id
  const plan = (row.plan_tier || 'free') as MeteredPlan
  const sent = await once(supabase, id, 'limits-start', from, async () => {
    // A yearly total is compared with a year, not with the month so far.
    const views = plan === 'free' ? row.views : (await loadUsage(supabase, id, now)).months.reduce((sum, m) => sum + m.views, 0)
    return mail(row, limitsStartEmail(plan, from, views, row.name))
  })
  if (sent || (await sentAt(supabase, id, 'limits-start', from))) {
    const { error } = await supabase.from('view_accounts').upsert({ account_id: id, limits_apply_from: from }, { onConflict: 'account_id' })
    if (error) throw new Error(error.message)
  }
  return sent
}

const mail = async (row: AccountRow, { subject, text, html, headers }: PlanEmail): Promise<boolean> =>
  row.email ? sendEmail({ to: row.email, subject, text, html, headers }) : false
