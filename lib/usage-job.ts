/**
 * The hourly look at everyone's views (app/api/cron/plan-usage): writes down what a
 * month used, sends the emails, and sets the day a free banner stops.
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
import { limitsStartEmail, nearEmail, stoppedEmail, usedUpEmail, type PlanEmail } from '@/lib/plan-emails'
import { GRACE_DAYS, NOTICE_DAYS, PLAN_SETTINGS, WARN_AT, formatViews, isMeteredPlan, newPricingOn, planLabelFor, type MeteredPlan } from '@/lib/plan-settings'
import { allRows, loadUsage, refreshBanners, settleAccount, type SettledMonth } from '@/lib/plan-usage'
import { ENDING, isoDay, limitFor, nextMonthStart, parseTime } from '@/lib/usage-math'

type Db = Pick<SupabaseClient, 'from' | 'rpc'>

/** Leave the rest for next hour after this long: the route may run 60 seconds. */
const STOP_STARTING_MS = 40_000
const AT_ONCE = 5
/** So that turning the new pricing on doesn't send hundreds of emails in one go. */
export const MAX_LIMIT_NOTICES = 40
/** How long before a renewal existing yearly customers hear about their limit. */
const RENEWAL_NOTICE_DAYS = 45

const DAY_MS = 86_400_000

/** A row of accounts_with_views (supabase/migrations/20261230000004_accounts_with_views.sql). */
export interface AccountRow {
  account_id: string; views: number; plan_tier: string | null; email: string | null; name: string | null
  created_at: string | null; upgraded_at: string | null; subscription_ends_at: string | null
  has_subscription: boolean; owns_lifetime: boolean; limits_apply_from: string | null; last_settled: string | null
}

/**
 * The day a limit starts for an account from before the new pricing, if its notice should
 * go out now. Free: the first of a month, at least NOTICE_DAYS away. Yearly: the first of
 * a month once the plan has renewed. Never halfway a month, whose views were free so far.
 */
export function limitStartFor(row: AccountRow, now: Date): string | null {
  const tier = row.plan_tier || 'free'
  // Without an address there is no telling them, and so no limit.
  if (!row.email || row.limits_apply_from || (row.owns_lifetime && tier !== 'free')) return null
  if (limitFor({ planTier: tier, createdAt: row.created_at, upgradedAt: row.upgraded_at }, now).applies) return null
  const earliest = isoDay(new Date(now.getTime() + NOTICE_DAYS * DAY_MS))
  if (tier === 'free') {
    // Small sites never reach a limit, so there is nothing to tell them.
    if (row.views < PLAN_SETTINGS.free.monthlyViews * WARN_AT) return null
    return firstOfMonthFrom(earliest)
  }
  if (tier !== 'pro_annual' || !row.has_subscription) return null
  const renews = parseTime(row.subscription_ends_at)
  if (!renews) return null
  const day = isoDay(renews)
  return day >= earliest && day <= isoDay(new Date(now.getTime() + RENEWAL_NOTICE_DAYS * DAY_MS)) ? firstOfMonthFrom(day) : null
}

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

  let limitNotices = 0
  const jobs: (() => Promise<void>)[] = []
  // On the 1st, last month gets its final count: its last hour came in after the last run.
  if (now.getUTCDate() === 1) {
    const last = viewMonth(new Date(now.getTime() - 2 * DAY_MS))
    for (const row of await accounts(last)) if (close(row)) jobs.push(async () => void (await settleAccount(supabase, row.account_id, now, last)))
  }
  for (const row of await accounts(month)) {
    const start = limitStartFor(row, now)
    if (start && limitNotices < MAX_LIMIT_NOTICES) {
      limitNotices++
      jobs.push(async () => { result.sent += await tellLimitStarts(supabase, row, start) })
    } else if (close(row)) {
      jobs.push(async () => { result.sent += await checkAccount(supabase, row, now) })
    }
  }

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
  await Promise.all(Array.from({ length: AT_ONCE }, work))
  return result
}

/** Near its plan's views, or past them. Everyone else has nothing to work out. */
const close = (row: AccountRow): boolean =>
  isMeteredPlan(row.plan_tier || 'free') && row.views >= PLAN_SETTINGS[(row.plan_tier || 'free') as MeteredPlan].monthlyViews * WARN_AT

async function checkAccount(supabase: Db, row: AccountRow, now: Date): Promise<number> {
  const id = row.account_id
  const settled = await settleAccount(supabase, id, now)
  if (!settled) return 0
  const usage = await loadUsage(supabase, id, now)
  if (!usage.limit || !usage.plan || usage.limit.status === 'fine') return 0
  // After a top-up or a move to another plan, running low again is news again.
  const period = `${settled.month}/${settled.allowance}/${usage.topups[0]?.date ?? 'none'}`
  const { status } = usage.limit

  if (status === 'near') return once(supabase, id, 'near', period, () => mail(row, nearEmail(usage, row.name)))
  if (status === 'stopped') {
    return once(supabase, id, 'stopped', `${period}/${usage.limit.stopsAt?.slice(0, 10)}`, async () => {
      await refreshBanners(supabase, id)
      return mail(row, stoppedEmail(usage, row.name))
    })
  }
  // Counted a moment apart; next hour the two agree.
  if (!settled.ran_out_at) return 0
  const plan = usage.plan
  // A corrected count can take an account back under its limit and its stop day with it. Going
  // over again on a later day is a new notice with a new week, or the stop would never return.
  const usedUp = `${period}/${settled.ran_out_at.slice(0, 10)}`
  if (PLAN_SETTINGS[plan].whenOver !== 'stop') {
    return once(supabase, id, 'used-up', usedUp, () => mail(row, usedUpEmail(usage, null, row.name)), () => tellUs(row, plan, usage.used))
  }
  if (settled.stops_at) return 0
  const stopFrom = (sent: Date) => new Date(sent.getTime() + GRACE_DAYS * DAY_MS)
  const inTime = (stop: Date) => isoDay(stop) < usage.resetsOn
  const sent = await once(supabase, id, 'used-up', usedUp, () => mail(row, usedUpEmail(usage, inTime(stopFrom(now)) ? stopFrom(now).toISOString() : null, row.name)))
  const told = sent ? now : await sentAt(supabase, id, 'used-up', usedUp)
  if (told && inTime(stopFrom(told))) await setStop(supabase, settled, stopFrom(told))
  return sent
}

/** Only while it is still used up, and never moves a day that was already set. */
async function setStop(supabase: Db, settled: SettledMonth, stopsAt: Date): Promise<void> {
  const { error } = await supabase
    .from('view_usage_months')
    .update({ stops_at: stopsAt.toISOString() })
    .eq('account_id', settled.account_id).eq('month', settled.month)
    .is('stops_at', null).not('ran_out_at', 'is', null)
  if (error) throw new Error(error.message)
}

/** Paid plans over their limit are Tyson's to talk to; nothing is charged or turned off. */
async function tellUs(row: AccountRow, plan: MeteredPlan, used: number): Promise<void> {
  await notifyAdmins(
    `cookie-banner.ca: ${row.email} used up their ${PLAN_SETTINGS[plan].name} views`,
    `${row.email} is on ${planLabelFor(plan)} and has had ${formatViews(used)} views this month, more than the ${formatViews(PLAN_SETTINGS[plan].monthlyViews)} included.\n\nTheir banner stays on. They got an email asking them to add views or move up.`,
  )
}

async function tellLimitStarts(supabase: Db, row: AccountRow, from: string): Promise<number> {
  const id = row.account_id
  // Cancelled: the plan ends instead of renewing, so there is no limit to announce.
  const { data: account, error: accountError } = await supabase.from('User').select('subscriptionStatus').eq('id', id).maybeSingle()
  if (accountError) throw new Error(accountError.message)
  if (row.plan_tier === 'pro_annual' && account?.subscriptionStatus === ENDING) return 0
  const sent = await once(supabase, id, 'limits-start', from, () => mail(row, limitsStartEmail((row.plan_tier || 'free') as MeteredPlan, from, row.views, row.name)))
  if (sent || (await sentAt(supabase, id, 'limits-start', from))) {
    const { error } = await supabase.from('view_accounts').upsert({ account_id: id, limits_apply_from: from }, { onConflict: 'account_id' })
    if (error) throw new Error(error.message)
  }
  return sent
}

const mail = async (row: AccountRow, { subject, text, html }: PlanEmail): Promise<boolean> =>
  row.email ? sendEmail({ to: row.email, subject, text, html }) : false

/**
 * Sends one notice at most once. Claimed first, so two runs can't both send it; given
 * back when it didn't leave, so next hour tries again. Returns how many were sent.
 * Marked right after it left: what follows from it can fail without sending it again.
 */
async function once(supabase: Db, account_id: string, kind: string, period: string, send: () => Promise<boolean>, after?: () => Promise<void>): Promise<number> {
  const { data: mine, error } = await supabase.rpc('claim_plan_notice', { p_account_id: account_id, p_kind: kind, p_period: period })
  if (error) throw new Error(error.message)
  if (!mine) return 0
  const notice = () => ({ account_id, kind, period })
  if (await send()) {
    const mark = () => supabase.from('plan_notices').update({ sent_at: new Date().toISOString() }).match(notice())
    const { error: markError } = (await mark()).error ? await mark() : { error: null }
    if (markError) throw new Error(markError.message)
    await after?.()
    return 1
  }
  const { error: giveBackError } = await supabase.from('plan_notices').delete().match(notice()).is('sent_at', null)
  if (giveBackError) throw new Error(giveBackError.message)
  throw new Error(`"${kind}" email for account ${account_id} was not sent`)
}

/** When a notice left, or null. Lets the next hour finish what should have followed from it. */
async function sentAt(supabase: Db, account_id: string, kind: string, period: string): Promise<Date | null> {
  const { data, error } = await supabase.from('plan_notices').select('sent_at').match({ account_id, kind, period }).maybeSingle()
  if (error) throw new Error(error.message)
  return parseTime(data?.sent_at)
}
