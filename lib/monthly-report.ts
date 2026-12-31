/**
 * The monthly report for Business: who gets it, what is in it, and turning it off. The
 * hourly job sends it (lib/usage-job.ts), the words are in lib/plan-emails.ts. It reads the
 * daily totals we already keep: one small row per banner per day, however busy the site is.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { sendEmail } from '@/lib/email'
import { SAMPLE_PAID_ABOVE_VIEWS_30D, viewMonth } from '@/lib/free-views'
import { monthReportEmail } from '@/lib/plan-emails'
import { once } from '@/lib/plan-notices'
import { BUSINESS_SIZES, PLAN_SETTINGS, isBusiness, isMeteredPlan } from '@/lib/plan-settings'
import { allRows, bannerMakers, loadUsage, type UsageSummary } from '@/lib/plan-usage'
import { HISTORY_DAYS, addDays, type Day } from '@/lib/traffic-spike'
import { countedDays, parseTime } from '@/lib/usage-math'

type Db = Pick<SupabaseClient, 'from' | 'rpc'>

const KIND = 'report'
/** From this hour (UTC) on the 1st: the last late counts are in, and it's morning in North America. */
const FROM_HOUR = 13
/** Emails that didn't leave are tried again until this day. After it, last month is old news. */
const LAST_DAY = 7
/** More banners than this only make the email long. */
const MAX_BANNERS = 5
const LONGEST_NAME = 60

export interface MonthReport {
  /** YYYY-MM-01. */
  month: string
  views: number
  /** The month before it. Null when the banner wasn't live for all of that month: then there is nothing fair to compare. */
  before: { month: string; views: number } | null
  /** Accepts per 100 views, as on the statistics page. */
  share: number | null
  shareBefore: number | null
  /** A busy banner reports 1 view in 20, so its numbers are close, not exact. That goes by its last 30 days, so a busy month before counts too. */
  about: boolean
  /** Busiest first, and only when more than one had views. */
  banners: { name: string; views: number; share: number }[]
  moreBanners: number
  /** Views this calendar year up to the end of the month, for accounts without a limit. Null when that is this month alone. */
  soFar: { views: number; about: boolean } | null
}

const monthBefore = (month: string): string => viewMonth(new Date(Date.parse(month) - 1))
const percent = (accepts: number, views: number): number => Math.min(100, Math.round((accepts / views) * 100))

export async function loadMonthReport(supabase: Db, account: { id: string; currentTeamId?: string | null }, usage: UsageSummary, now: Date): Promise<MonthReport> {
  const end = viewMonth(now)
  const month = monthBefore(end)
  const earlier = monthBefore(month)
  const makers = await bannerMakers(supabase, account)
  const rows = makers.length
    ? await allRows<{ banner_id: string; date: string; impressions: number; accepts: number; rejects: number }>((a, b) =>
        supabase.from('banner_stats').select('user_id, banner_id, date, impressions, accepts, rejects')
          // The days before are what tells a bot flood from a normal day.
          .in('user_id', makers).gte('date', addDays(earlier, -HISTORY_DAYS)).lt('date', end).order('date').order('banner_id').order('user_id').range(a, b))
    : []

  const daysOf = new Map<string, Day[]>()
  const accepts = new Map<string, number>()
  const raw = new Map<string, number>()
  const add = (to: Map<string, number>, key: string, n: number) => to.set(key, (to.get(key) || 0) + n)
  let firstDay = end
  for (const row of rows) {
    const date = String(row.date).slice(0, 10)
    const day = { date, views: Number(row.impressions) || 0, choices: (Number(row.accepts) || 0) + (Number(row.rejects) || 0) }
    daysOf.set(row.banner_id, [...(daysOf.get(row.banner_id) || []), day])
    add(accepts, `${row.banner_id} ${date.slice(0, 7)}`, Number(row.accepts) || 0)
    add(raw, `${row.banner_id} ${date.slice(0, 7)}`, day.views)
    if (day.views && date < firstDay) firstDay = date
  }

  // Bot floods are left out the same way as in the account's own total (loadViews).
  const limit = PLAN_SETTINGS[isMeteredPlan(usage.planTier) ? usage.planTier : 'business'].monthlyViews
  const counted = new Map<string, number>()
  daysOf.forEach((days, banner) => countedDays(days, limit).forEach((d) => add(counted, `${banner} ${d.date.slice(0, 7)}`, d.views)))
  const shareIn = (of: string): number | null => {
    const total = (map: Map<string, number>) => Array.from(map).reduce((sum, [key, n]) => (key.endsWith(` ${of.slice(0, 7)}`) ? sum + n : sum), 0)
    const views = total(counted)
    return views ? percent(total(accepts), views) : null
  }

  const viewsIn = (of: string) => usage.months.find((m) => m.month === of)?.views ?? 0
  const wholeMonthBefore = firstDay <= earlier || usage.months.some((m) => m.month < earlier && m.views > 0)
  const key = (banner: string) => `${banner} ${month.slice(0, 7)}`
  const banners = usage.banners
    .map((b) => ({ name: shorten(b.name), views: counted.get(key(b.id)) || 0, accepts: accepts.get(key(b.id)) || 0 }))
    .filter((b) => b.views > 0)
    .sort((a, b) => b.views - a.views)
    .map((b) => ({ name: b.name, views: b.views, share: percent(b.accepts, b.views) }))
  // Someone who joined the workspace brings a banner whose older views aren't in the account's total. A list that adds up to more only confuses.
  const several = banners.length > 1 && banners.reduce((sum, b) => sum + b.views, 0) <= viewsIn(month) * 1.01
  return {
    month,
    views: viewsIn(month),
    before: wholeMonthBefore ? { month: earlier, views: viewsIn(earlier) } : null,
    share: shareIn(month),
    shareBefore: wholeMonthBefore ? shareIn(earlier) : null,
    about: Array.from(raw).some(([k, n]) => !k.endsWith(` ${addDays(earlier, -1).slice(0, 7)}`) && n >= SAMPLE_PAID_ABOVE_VIEWS_30D),
    banners: several ? banners.slice(0, MAX_BANNERS) : [],
    moreBanners: several ? Math.max(0, banners.length - MAX_BANNERS) : 0,
    soFar: usage.limit ? null : await yearSoFar(supabase, account.id, usage, month),
  }
}

/** Names are typed by people: one line, and not a whole sentence. */
function shorten(name: string): string {
  const line = name.replace(/\s+/g, ' ').trim()
  return line.length > LONGEST_NAME ? `${line.slice(0, LONGEST_NAME - 1).trimEnd()}…` : line
}

async function yearSoFar(supabase: Db, accountId: string, usage: UsageSummary, month: string): Promise<MonthReport['soFar']> {
  const year = month.slice(0, 4)
  const months = usage.months.filter((m) => m.month.startsWith(year) && m.month <= month).map((m) => m.views)
  // The usage page goes 11 months back. In January that leaves out the January before.
  if (month.endsWith('-12-01')) {
    const january = await allRows<{ views: number }>((a, b) =>
      supabase.from('view_days').select('views').eq('account_id', accountId).gte('day', `${year}-01-01`).lt('day', `${year}-02-01`).order('day').range(a, b))
    months.push(january.reduce((sum, d) => sum + (Number(d.views) || 0), 0))
  }
  return months.filter(Boolean).length > 1 ? { views: months.reduce((a, b) => a + b, 0), about: months.some((n) => n >= SAMPLE_PAID_ABOVE_VIEWS_30D) } : null
}

// ── Who gets it, once a month ───────────────────────────────────────

export interface ReportAccount { id: string; email: string; name: string | null; planTier: string; currentTeamId: string | null; upgradedAt: string | null }

/** Everyone on Business who hasn't had last month's report yet and didn't turn it off. Empty except at the start of a month. */
export async function reportsDue(supabase: Db, now: Date): Promise<ReportAccount[]> {
  const day = now.getUTCDate()
  if (day > LAST_DAY || (day === 1 && now.getUTCHours() < FROM_HOUR)) return []
  const thisMonth = viewMonth(now)
  const accounts = (await allRows<ReportAccount>((a, b) =>
    supabase.from('User').select('id, email, name, planTier, currentTeamId, upgradedAt').in('planTier', [...BUSINESS_SIZES]).order('id').range(a, b)))
    // Bought this month: their first report is about this month. Someone who moved up from Pro has numbers for last month, and gets them.
    .filter((account) => account.email && !((parseTime(account.upgradedAt)?.getTime() ?? 0) >= Date.parse(thisMonth)))
  if (!accounts.length) return []
  const [off, done] = await Promise.all([
    allRows<{ account_id: string }>((a, b) => supabase.from('view_accounts').select('account_id').not('monthly_report_off_at', 'is', null).order('account_id').range(a, b)),
    allRows<{ account_id: string }>((a, b) => supabase.from('plan_notices').select('account_id').eq('kind', KIND).eq('period', monthBefore(thisMonth)).not('sent_at', 'is', null).order('account_id').range(a, b)),
  ])
  const skip = new Set([...off, ...done].map((row) => row.account_id))
  return accounts.filter((account) => !skip.has(account.id))
}

/** Returns how many emails were sent: 1, or 0 when there was nothing to report. */
export async function sendMonthReport(supabase: Db, account: ReportAccount, now: Date): Promise<number> {
  const month = monthBefore(viewMonth(now))
  return once(supabase, account.id, KIND, month, async () => {
    const usage = await loadUsage(supabase, account.id, now)
    // They may have left Business, or turned it off, since the list was made.
    if (!isBusiness(usage.planTier) || !(await reportSetting(supabase, account.id))?.on) return 'nothing'
    const report = await loadMonthReport(supabase, account, usage, now)
    if (!report.views) {
      const seenBefore = usage.months.some((m) => m.month === monthBefore(month) && m.views > 0)
      const isNew = (parseTime(account.upgradedAt)?.getTime() ?? 0) >= Date.parse(month)
      // No views is worth one email, not one every month.
      if (!usage.banners.length || !(seenBefore || isNew)) return 'nothing'
    }
    const { subject, text, html, headers } = monthReportEmail(usage, report, account.id, account.name)
    return sendEmail({ to: account.email, subject, text, html, headers })
  })
}

// ── On or off ───────────────────────────────────────────────────────

/** An account's own setting, or null when the account is gone. Off stays off, also after leaving Business and coming back. */
export async function reportSetting(supabase: Pick<SupabaseClient, 'from'>, accountId: string): Promise<{ /** On a plan that has the report. */ included: boolean; on: boolean } | null> {
  const [user, extra] = await Promise.all([
    supabase.from('User').select('planTier').eq('id', accountId).maybeSingle(),
    supabase.from('view_accounts').select('monthly_report_off_at').eq('account_id', accountId).maybeSingle(),
  ])
  if (user.error || extra.error) throw new Error((user.error || extra.error)!.message)
  return user.data ? { included: isBusiness(user.data.planTier), on: !extra.data?.monthly_report_off_at } : null
}

export async function setReport(supabase: Pick<SupabaseClient, 'from'>, accountId: string, on: boolean): Promise<void> {
  const { error } = await supabase.from('view_accounts').upsert({ account_id: accountId, monthly_report_off_at: on ? null : new Date().toISOString() }, { onConflict: 'account_id' })
  if (error) throw new Error(error.message)
}
