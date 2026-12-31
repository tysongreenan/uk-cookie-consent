/** Loads one account's banner views, limit and top-ups. The account is whoever holds the plan. */
import type { SupabaseClient } from '@supabase/supabase-js'
import { invalidateBannerCache } from '@/lib/banner-cache'
import { SAMPLE_PAID_ABOVE_VIEWS_30D, FULL_COUNT_UNTIL, viewMonth } from '@/lib/free-views'
import { hasProFeatures } from '@/lib/plan-restrictions'
import { PLAN_SETTINGS, WARN_AT, billedBy, includedViews, isMeteredPlan, type BillingPeriod, type MeteredPlan } from '@/lib/plan-settings'
import { HISTORY_DAYS, addDays, type Day } from '@/lib/traffic-spike'
import {
  DAYS_A_MONTH, cheapestFix, countedDays, dailyPace, isoDay, limitFor, nextMonthStart, nextStep, ownsLifetimePro, parseTime, periodFor, planEnd, runsOutOn, statusFor, yearAnchor,
  type Fix, type Limit, type NextStep, type Period, type PlanEnd, type UsageStatus,
} from '@/lib/usage-math'

import { hasTeamPermission, type TeamRole } from '@/types'

type Db = Pick<SupabaseClient, 'from'>
type DbWithRpc = Pick<SupabaseClient, 'from' | 'rpc'>
/** The database hands out at most 1,000 rows at a time. */
const PAGE = 1000
const HISTORY_MONTHS = 12
/** Days are kept from this many months back, always: a billing year that just ended still has to be added up. */
const DAYS_KEPT_MONTHS = 13

export async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    const batch = (data || []) as T[]
    rows.push(...batch)
    if (batch.length < PAGE) return rows
  }
}

/**
 * Whose banners use this account's views: its own, and those of people working in a
 * workspace it owns. Same rule as banner.js, which looks from the banner to the account.
 */
export async function bannerMakers(supabase: Db, account: { id: string; currentTeamId?: string | null }): Promise<string[]> {
  const { data: teams, error } = await supabase.from('Team').select('id').eq('owner_id', account.id)
  if (error) throw new Error(error.message)
  const teamIds = (teams || []).map((t: { id: string }) => t.id)
  const makers = new Set<string>()
  if (teamIds.length) {
    const members = await allRows<{ id: string }>((a, b) => supabase.from('User').select('id').in('currentTeamId', teamIds).order('id').range(a, b))
    members.forEach((m) => makers.add(m.id))
  }
  // While the owner is working in someone else's workspace, their banners use that account's views.
  if (!account.currentTeamId || teamIds.includes(account.currentTeamId)) makers.add(account.id)
  return Array.from(makers)
}

export interface AccountViews {
  /** Counted views per day for the last 13 months, all banners together, oldest first. */
  days: { date: string; views: number }[]
  /** Months of Free from before the new pricing were only counted per month (YYYY-MM-01). */
  monthly: Map<string, number>
  /** This month, per banner. */
  perBanner: Map<string, number>
  /** A busy banner reports 1 view in 20, so its numbers are close, not exact. */
  sampled: boolean
}

const monthsBack = (now: Date, months: number): string => viewMonth(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, 1)))

/**
 * Finished days come from view_days, one row per account per day. Only the days since the
 * last one kept, and this month for the numbers per banner, are worked out from the
 * banners' own daily totals; the finished ones among them are then kept too. So a year is
 * a few hundred small rows, however busy the site is or however many banners it has.
 */
export async function loadViews(supabase: Db, accountId: string, makers: string[], planTier: string, now: Date): Promise<AccountViews> {
  const thisMonth = viewMonth(now)
  const today = isoDay(now)
  const oldest = monthsBack(now, DAYS_KEPT_MONTHS)
  const kept = await allRows<{ day: string; views: number }>((a, b) =>
    supabase.from('view_days').select('day, views').eq('account_id', accountId).gte('day', oldest).order('day').range(a, b))
  const byDay = new Map(kept.map((row) => [String(row.day).slice(0, 10), Number(row.views) || 0]))
  const lastKept = kept.length ? String(kept[kept.length - 1].day).slice(0, 10) : ''
  const firstNew = lastKept ? addDays(lastKept, 1) : oldest
  const from = firstNew < thisMonth ? firstNew : thisMonth

  const views: AccountViews = { days: [], monthly: new Map(), perBanner: new Map(), sampled: false }
  const [daily, monthly] = makers.length ? await Promise.all([
    allRows<{ user_id: string; banner_id: string; date: string; impressions: number; accepts: number; rejects: number }>((a, b) =>
      supabase.from('banner_stats').select('user_id, banner_id, date, impressions, accepts, rejects')
        .in('user_id', makers).gte('date', addDays(from, -HISTORY_DAYS)).order('date').order('banner_id').order('user_id').range(a, b)),
    allRows<{ user_id: string; banner_id: string; month: string; views: number }>((a, b) =>
      supabase.from('free_view_counts').select('user_id, banner_id, month, views')
        .in('user_id', makers).gte('month', oldest).order('month').order('banner_id').order('user_id').range(a, b)),
  ]) : [[], []]

  const limit = isMeteredPlan(planTier) ? PLAN_SETTINGS[planTier].monthlyViews : PLAN_SETTINGS.pro_annual.monthlyViews
  const addToBanner = (bannerId: string, count: number) => views.perBanner.set(bannerId, (views.perBanner.get(bannerId) || 0) + count)
  // Deleted banners stay in: deleting one doesn't hand its views back.
  const daysOf = new Map<string, Day[]>()
  for (const r of daily) {
    const day = { date: String(r.date).slice(0, 10), views: Number(r.impressions) || 0, choices: (Number(r.accepts) || 0) + (Number(r.rejects) || 0) }
    const days = daysOf.get(r.banner_id)
    if (days) days.push(day)
    else daysOf.set(r.banner_id, [day])
  }
  const fresh = new Map<string, number>()
  daysOf.forEach((days, bannerId) => {
    for (const day of countedDays(days, limit)) {
      if (day.date >= firstNew) fresh.set(day.date, (fresh.get(day.date) || 0) + day.views)
      if (day.date >= thisMonth) addToBanner(bannerId, day.views)
    }
  })
  fresh.forEach((count, date) => byDay.set(date, count))
  for (const row of monthly) {
    const month = String(row.month).slice(0, 10)
    views.monthly.set(month, (views.monthly.get(month) || 0) + (Number(row.views) || 0))
    if (month === thisMonth) addToBanner(row.banner_id, Number(row.views) || 0)
  }
  views.days = Array.from(byDay, ([date, count]) => ({ date, views: count })).sort((a, b) => (a.date < b.date ? -1 : 1))

  const sampledFrom = hasProFeatures(planTier) ? SAMPLE_PAID_ABOVE_VIEWS_30D : FULL_COUNT_UNTIL
  views.sampled = Array.from(views.perBanner.values()).some((count) => count >= sampledFrom)

  // Yesterday can still get a last late count, so it is kept from tomorrow on. Days without
  // views are kept too: someone who joins later doesn't bring views from before they did.
  const firstDay = lastKept ? firstNew : Array.from(fresh.keys()).sort()[0] ?? addDays(today, -2)
  const finished: { account_id: string; day: string; views: number }[] = []
  for (let day = firstDay; day < addDays(today, -1); day = addDays(day, 1)) finished.push({ account_id: accountId, day, views: fresh.get(day) || 0 })
  if (finished.length) {
    // Two at once write the same numbers. A failure only means working them out again next time.
    const { error } = await supabase.from('view_days').upsert(finished, { onConflict: 'account_id,day', ignoreDuplicates: true })
    if (error) console.error('[USAGE] could not keep finished days:', error.message)
  }
  return views
}

/** Views that count in a period. Counts from before the new pricing are per month, so they only fit a whole month. */
export function viewsIn(views: Pick<AccountViews, 'days' | 'monthly'>, period: Period): number {
  const days = views.days.reduce((sum, d) => (d.date >= period.countFrom && d.date < period.end ? sum + d.views : sum), 0)
  return days + (period.paid ? 0 : views.monthly.get(period.countFrom) || 0)
}

/** The database calls every billing period of a paid plan a 'year', also when it is a month long: ends_on says how long it is. */
export const keptAs = (period: Period): 'month' | 'year' => (period.paid ? 'year' : 'month')

export interface UsageSummary {
  planTier: string
  /** Set on every plan except lifetime and enterprise. */
  plan: MeteredPlan | null
  /** How they pay for it. Null on Free, lifetime and enterprise. */
  billing: BillingPeriod | null
  /** The day a plan paid by the month is billed again. Null when it isn't, or isn't sure to be. */
  renewsOn: string | null
  /** Bought Pro once for life, also while a yearly plan runs on top. */
  ownsLifetime: boolean
  /** Views in `period`. */
  used: number
  about: boolean
  /** The billing year or month where a paid plan has a limit, the calendar month everywhere else. */
  period: Period
  /** The day views start again. */
  resetsOn: string
  usedThisMonth: number
  /** Only when a limit applies now. */
  limit: { included: number; /** Until they run out, added views too. */ left: number; topupLeft: number; /** Added views this period has used. */ topupUsed: number; status: UsageStatus; stopsAt: string | null; runsOutOn: string | null; next: NextStep } | null
  /** Notice was given: a limit starts on this day. */
  limitFrom: string | null
  /** They moved to another plan partway, or bought views when they were already over, so this period's total is not the plan's own. */
  partYear: boolean
  /** A limit is coming and this pace goes past it: the cheapest way on. */
  fix: Fix | null
  /** Cancelled, and running until this day. */
  ends: PlanEnd | null
  /** A payment for the plan failed: the renewal, or the difference for a bigger one. */
  paymentDue: boolean
  /** Views a month at the pace of the last two weeks (90 days for a yearly total); null when it's too early to say. */
  monthlyPace: number | null
  banners: { id: string; name: string; views: number }[]
  /** This month's views of banners that have been deleted since. */
  deletedBannerViews: number
  /** Oldest first, this month last. */
  months: { month: string; views: number }[]
  topups: { date: string; cents: number; currency: string; views: number; refunded: number }[]
}

export async function loadUsage(supabase: Db, accountId: string, now: Date = new Date()): Promise<UsageSummary> {
  const { data: account, error } = await supabase
    .from('User').select('id, planTier, billingCycle, currentTeamId, createdAt, upgradedAt, stripePaymentIntentId, loyaltyUpgradeEligible, subscriptionStatus, subscriptionEndsAt').eq('id', accountId).single()
  if (error || !account) throw new Error(error?.message || 'account not found')
  const planTier: string = account.planTier || 'free'
  const month = viewMonth(now)
  const since = monthsBack(now, HISTORY_MONTHS - 1)

  const makers = await bannerMakers(supabase, account)
  const { data: extra, error: extraError } = await supabase.from('view_accounts').select(ACCOUNT_EXTRA).eq('account_id', accountId).maybeSingle()
  if (extraError) throw new Error(extraError.message)
  const limit = limitFor({ ...account, planTier, limitsApplyFrom: extra?.limits_apply_from, starterFrom: extra?.starter_from }, now)
  // Without a limit there is no yearly total to show, so those plans are shown by the month.
  const period = periodOf({ ...account, planTier: limit.applies ? planTier : 'none' }, extra, now, limit)
  const [banners, views, settled, topups] = await Promise.all([
    makers.length
      ? allRows<{ id: string; name: string | null }>((a, b) => supabase.from('SimpleBanners').select('id, name').in('userId', makers).order('id').range(a, b))
      : [],
    loadViews(supabase, accountId, makers, planTier, now),
    supabase.from('view_periods').select('allowance, topup_used, waived, stops_at').eq('account_id', accountId).eq('kind', keptAs(period)).eq('starts_on', period.start).maybeSingle(),
    supabase.from('view_topups').select('created_at, amount_cents, currency, views, views_taken_back').eq('account_id', accountId).order('created_at', { ascending: false }).limit(50),
  ])
  const failed = settled.error || topups.error
  if (failed) throw new Error(failed.message)

  const perMonth = new Map(views.monthly)
  for (const d of views.days) perMonth.set(`${d.date.slice(0, 7)}-01`, (perMonth.get(`${d.date.slice(0, 7)}-01`) || 0) + d.views)
  const used = viewsIn(views, period)
  const usedThisMonth = perMonth.get(month) || 0
  const resetsOn = period.end
  const perDay = dailyPace(views.days, now, period.kind)
  const plan = isMeteredPlan(planTier) ? planTier : null
  const billing = plan && plan !== 'free' ? billedBy(account) : null

  const summary: UsageSummary = {
    planTier, plan, billing, renewsOn: null, ownsLifetime: ownsLifetimePro({ ...account, planTier }), used, about: views.sampled || (period.paid && busyMonthIn(perMonth, period, planTier)),
    period, resetsOn, usedThisMonth, limit: null,
    limitFrom: 'from' in limit ? limit.from : null, partYear: false, fix: null, ends: planEnd({ ...account, planTier }, now),
    paymentDue: account.subscriptionStatus === 'past_due' && plan !== null && plan !== 'free',
    monthlyPace: perDay === null ? null : Math.round(perDay * DAYS_A_MONTH),
    banners: banners.map((b) => ({ id: b.id, name: b.name || 'Unnamed banner', views: views.perBanner.get(b.id) || 0 })).sort((a, b) => b.views - a.views),
    deletedBannerViews: 0,
    months: monthsBetween(since, month).map((m) => ({ month: m, views: perMonth.get(m) || 0 })),
    topups: (topups.data || []).map((t) => ({
      date: t.created_at, cents: t.amount_cents, currency: t.currency, views: Number(t.views), refunded: Number(t.views_taken_back) || 0,
    })),
  }
  const renews = parseTime(account.subscriptionEndsAt)
  if (billing === 'month' && account.subscriptionStatus === 'active' && renews && renews > now) summary.renewsOn = isoDay(renews)
  summary.deletedBannerViews = Math.max(0, usedThisMonth - summary.banners.reduce((sum, b) => sum + b.views, 0))
  if (limit.applies && plan) {
    // The same sum the database makes (settle_view_usage), on this minute's count.
    const included = settled.data ? Number(settled.data.allowance) || 0 : includedViews(plan, period.kind)
    const waived = Number(settled.data?.waived) || 0
    const topupViews = (Number(extra?.topup_balance) || 0) + (Number(settled.data?.topup_used) || 0)
    const topupLeft = Math.max(0, topupViews - Math.max(0, used - included - waived))
    const available = included + waived + topupViews
    const left = Math.max(0, available - used)
    const stopsAt = PLAN_SETTINGS[plan].whenOver === 'stop' && left === 0 ? settled.data?.stops_at ?? null : null
    // On a paid plan, once they use their balance, only the last bit of it is worth a warning.
    const onBalance = period.paid && used >= included + waived && left > PLAN_SETTINGS[plan].topupViews * (1 - WARN_AT)
    const status = onBalance ? 'fine' : statusFor({ used, available, stopsAt }, now)
    const daysLeft = (Date.parse(resetsOn) - now.getTime()) / 86_400_000
    summary.limit = {
      // On a paid plan, views that were let go when they bought more are part of what the period has.
      included: period.paid ? included + waived : included,
      left, topupLeft, topupUsed: topupViews - topupLeft, status, stopsAt,
      runsOutOn: runsOutOn(left, perDay, now, resetsOn),
      next: nextStep({
        plan, banners: banners.length, left, perDay, daysLeft, status, ending: summary.ends !== null, billing: billing ?? undefined,
        year: period.kind === 'year' ? { ...period, today: isoDay(now) } : undefined,
      }),
    }
    summary.partYear = summary.limit.included !== includedViews(plan, period.kind)
  }
  if (plan && !summary.ends && summary.limitFrom) summary.fix = cheapestFix(plan, banners.length, summary.monthlyPace ?? usedThisMonth)
  // Months before the account had a banner would only be zeros.
  while (summary.months.length > 1 && summary.months[0].views === 0) summary.months.shift()
  return summary
}

const ACCOUNT_EXTRA = 'topup_balance, limits_apply_from, starter_from, year_anchor, free_from'
type AccountExtra = { limits_apply_from?: string | null; starter_from?: string | null; year_anchor?: string | null; free_from?: string | null } | null

/** The period an account is in, from what the User row and view_accounts say. */
const periodOf = (account: { planTier: string; billingCycle?: string | null; upgradedAt?: string | null }, extra: AccountExtra, now: Date, limit: Limit): Period =>
  periodFor({ ...account, yearAnchor: extra?.year_anchor, freeFrom: extra?.free_from }, now, 'since' in limit ? limit.since : undefined)

/** A month this busy was counted as one view in 20 on at least some days. */
function busyMonthIn(perMonth: Map<string, number>, period: Period, planTier: string): boolean {
  const sampledFrom = hasProFeatures(planTier) ? SAMPLE_PAID_ABOVE_VIEWS_30D : FULL_COUNT_UNTIL
  // A billing month starts partway through a calendar month, which may have been the busy one.
  const from = period.kind === 'month' ? `${period.countFrom.slice(0, 7)}-01` : period.countFrom
  return Array.from(perMonth).some(([month, count]) => month >= from && month < period.end && count >= sampledFrom)
}

function monthsBetween(first: string, last: string): string[] {
  const months = [first]
  while (months[months.length - 1] < last) months.push(nextMonthStart(months[months.length - 1]))
  return months
}


export interface UsageViewer {
  /** 'owner' can also buy. 'view' is a workspace admin. Editors and viewers get 'none', as with other billing. */
  access: 'owner' | 'view' | 'none'
  accountId: string
  ownerName: string | null
  /** The workspace this was decided for. Null on their own account, or when they aren't in it any more. */
  teamId: string | null
}

/** Whose usage this person sees: the owner of the workspace they are in, read fresh from the database. */
export async function usageViewer(supabase: Db, userId: string): Promise<UsageViewer> {
  const own: UsageViewer = { access: 'owner', accountId: userId, ownerName: null, teamId: null }
  const { data: user, error } = await supabase.from('User').select('currentTeamId').eq('id', userId).single()
  if (error) throw new Error(error.message)
  if (!user?.currentTeamId) return own
  const { data: team, error: teamError } = await supabase.from('Team').select('owner_id').eq('id', user.currentTeamId).maybeSingle()
  if (teamError) throw new Error(teamError.message)
  if (!team?.owner_id) return own
  if (team.owner_id === userId) return { ...own, teamId: user.currentTeamId }
  const [{ data: member, error: memberError }, { data: owner }] = await Promise.all([
    supabase.from('TeamMember').select('role').eq('team_id', user.currentTeamId).eq('user_id', userId).maybeSingle(),
    supabase.from('User').select('name, email').eq('id', team.owner_id).maybeSingle(),
  ])
  if (memberError) throw new Error(memberError.message)
  // Removed from the workspace: back to their own account.
  if (!member) return own
  return {
    access: hasTeamPermission(member.role as TeamRole, 'admin') ? 'view' : 'none',
    accountId: team.owner_id,
    ownerName: owner?.name || owner?.email || null,
    teamId: user.currentTeamId,
  }
}

// ── Writing it down ─────────────────────────────────────────────────

/** One period of one account as the database keeps it. */
export interface SettledPeriod {
  account_id: string
  /** 'year' on every paid plan, see keptAs. */
  kind: 'month' | 'year'
  starts_on: string
  ends_on: string
  views: number
  plan_views: number
  allowance: number
  topup_used: number
  waived: number
  ran_out_at: string | null
  stops_at: string | null
}

/**
 * Counts a period's views again and lets the database work out what they used up. Gives
 * the same answer however often it runs. Null for plans without views (lifetime).
 *
 * `at` picks an earlier period, to give it its final count: it is judged by the limits of
 * that time, not by one that started since. Null when the account wasn't on this plan then.
 * `before`: views from this day on count in another period, and don't use up this one.
 */
export async function settleAccount(supabase: DbWithRpc, accountId: string, now: Date = new Date(), at: Date = now, before?: string): Promise<SettledPeriod | null> {
  const [{ data: account, error }, { data: extra, error: extraError }] = await Promise.all([
    supabase.from('User').select('id, planTier, billingCycle, currentTeamId, createdAt, upgradedAt, stripePaymentIntentId, loyaltyUpgradeEligible').eq('id', accountId).single(),
    supabase.from('view_accounts').select(ACCOUNT_EXTRA).eq('account_id', accountId).maybeSingle(),
  ])
  if (error || !account) throw new Error(error?.message || 'account not found')
  if (extraError) throw new Error(extraError.message)
  const planTier: string = account.planTier || 'free'
  if (!isMeteredPlan(planTier)) return null
  const limit = limitFor({ ...account, planTier, limitsApplyFrom: extra?.limits_apply_from, starterFrom: extra?.starter_from }, at)
  const period = periodOf({ ...account, planTier }, extra, at, limit)
  if (at < now) {
    const began = period.paid ? yearAnchor({ ...account, yearAnchor: extra?.year_anchor }, now) : extra?.free_from
    if (began && began > isoDay(at)) return null
  }
  const views = await loadViews(supabase, accountId, await bannerMakers(supabase, account), planTier, now)
  const { data, error: settleError } = await supabase.rpc('settle_view_usage', {
    p_account_id: accountId,
    p_kind: keptAs(period),
    p_starts_on: period.start,
    p_ends_on: period.end,
    p_views: viewsIn(views, before && before < period.end ? { ...period, end: before } : period),
    p_plan_views: includedViews(planTier, period.kind),
    p_enforce: limit.applies,
  })
  if (settleError) throw new Error(settleError.message)
  return (Array.isArray(data) ? data[0] : data) as SettledPeriod
}

/**
 * Makes the CDN fetch an account's banners again, after a purchase or when they stop.
 * Never throws: without it the change just takes as long as the cache lasts.
 */
export async function refreshBanners(supabase: Db, accountId: string): Promise<void> {
  try {
    const { data: account, error } = await supabase.from('User').select('id, currentTeamId').eq('id', accountId).single()
    if (error || !account) throw new Error(error?.message || 'account not found')
    const makers = await bannerMakers(supabase, account)
    if (!makers.length) return
    const banners = await allRows<{ id: string }>((a, b) => supabase.from('SimpleBanners').select('id').in('userId', makers).order('id').range(a, b))
    for (let i = 0; i < banners.length; i += 20) await Promise.all(banners.slice(i, i + 20).map((b) => invalidateBannerCache(b.id)))
  } catch (error) {
    console.error('[USAGE] could not refresh banners:', error instanceof Error ? error.message : error)
  }
}
