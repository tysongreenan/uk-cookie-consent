/** Loads one account's banner views, limit and top-ups. The account is whoever holds the plan. */
import type { SupabaseClient } from '@supabase/supabase-js'
import { invalidateBannerCache } from '@/lib/banner-cache'
import { SAMPLE_PAID_ABOVE_VIEWS_30D, FULL_COUNT_UNTIL, viewMonth } from '@/lib/free-views'
import { hasProFeatures } from '@/lib/plan-restrictions'
import { PLAN_SETTINGS, isMeteredPlan, type MeteredPlan } from '@/lib/plan-settings'
import { HISTORY_DAYS, addDays, type Day } from '@/lib/traffic-spike'
import {
  DAYS_A_MONTH, cheapestFix, countedDays, dailyPace, limitFor, nextMonthStart, nextStep, ownsLifetimePro, planEnd, runsOutOn, statusFor,
  type Fix, type NextStep, type PlanEnd, type UsageStatus,
} from '@/lib/usage-math'

import { hasTeamPermission, type TeamRole } from '@/types'

type Db = Pick<SupabaseClient, 'from'>
type DbWithRpc = Pick<SupabaseClient, 'from' | 'rpc'>
/** The database hands out at most 1,000 rows at a time. */
const PAGE = 1000
const HISTORY_MONTHS = 6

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
  /** Counted views per day, all banners together, oldest first. */
  days: { date: string; views: number }[]
  /** Views per month (YYYY-MM-01), including months counted before the new pricing. */
  months: Map<string, number>
  /** This month, per banner. */
  perBanner: Map<string, number>
  /** A busy banner reports 1 view in 20, so its numbers are close, not exact. */
  sampled: boolean
}

export async function loadViews(supabase: Db, makers: string[], planTier: string, since: string, now: Date): Promise<AccountViews> {
  const views: AccountViews = { days: [], months: new Map(), perBanner: new Map(), sampled: false }
  if (!makers.length) return views
  const thisMonth = viewMonth(now)
  const historyFrom = addDays(since, -HISTORY_DAYS)
  const [daily, monthly] = await Promise.all([
    allRows<{ user_id: string; banner_id: string; date: string; impressions: number; accepts: number; rejects: number }>((a, b) =>
      supabase.from('banner_stats').select('user_id, banner_id, date, impressions, accepts, rejects')
        .in('user_id', makers).gte('date', historyFrom).order('date').order('banner_id').order('user_id').range(a, b)),
    allRows<{ user_id: string; banner_id: string; month: string; views: number }>((a, b) =>
      supabase.from('free_view_counts').select('user_id, banner_id, month, views')
        .in('user_id', makers).gte('month', since).order('month').order('banner_id').order('user_id').range(a, b)),
  ])

  const limit = isMeteredPlan(planTier) ? PLAN_SETTINGS[planTier].monthlyViews : PLAN_SETTINGS.pro_annual.monthlyViews
  const sampledFrom = hasProFeatures(planTier) ? SAMPLE_PAID_ABOVE_VIEWS_30D : FULL_COUNT_UNTIL
  const byDay = new Map<string, number>()
  const add = (bannerId: string, month: string, count: number) => {
    views.months.set(month, (views.months.get(month) || 0) + count)
    if (month === thisMonth) views.perBanner.set(bannerId, (views.perBanner.get(bannerId) || 0) + count)
  }
  // Deleted banners stay in: deleting one doesn't hand its views back.
  const daysOf = new Map<string, Day[]>()
  for (const r of daily) {
    const day = { date: String(r.date).slice(0, 10), views: Number(r.impressions) || 0, choices: (Number(r.accepts) || 0) + (Number(r.rejects) || 0) }
    const days = daysOf.get(r.banner_id)
    if (days) days.push(day)
    else daysOf.set(r.banner_id, [day])
  }
  daysOf.forEach((days, bannerId) => {
    for (const day of countedDays(days, limit)) {
      if (day.date < since) continue
      byDay.set(day.date, (byDay.get(day.date) || 0) + day.views)
      add(bannerId, `${day.date.slice(0, 7)}-01`, day.views)
    }
  })
  for (const row of monthly) add(row.banner_id, String(row.month).slice(0, 10), Number(row.views) || 0)

  views.days = Array.from(byDay, ([date, count]) => ({ date, views: count })).sort((a, b) => (a.date < b.date ? -1 : 1))
  views.sampled = Array.from(views.perBanner.values()).some((count) => count >= sampledFrom)
  return views
}

export interface UsageSummary {
  planTier: string
  /** Set on every plan except lifetime and enterprise. */
  plan: MeteredPlan | null
  /** Bought Pro once for life, also while a yearly plan runs on top. */
  ownsLifetime: boolean
  used: number
  about: boolean
  resetsOn: string
  /** Only when a limit applies now. */
  limit: { included: number; topupLeft: number; status: UsageStatus; stopsAt: string | null; runsOutOn: string | null; next: NextStep } | null
  /** Notice was given: a limit starts on this day. */
  limitFrom: string | null
  /** This month still has the views of a bigger plan they had. The next one doesn't. */
  biggerThisMonth: boolean
  /** A smaller limit is coming (either of the two above) and this pace goes past it: the cheapest way on. */
  fix: Fix | null
  /** Cancelled, and running until this day. */
  ends: PlanEnd | null
  /** Views a month at the pace of the last two weeks; null when it's too early to say. */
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
    .from('User').select('id, planTier, currentTeamId, createdAt, upgradedAt, stripePaymentIntentId, loyaltyUpgradeEligible, subscriptionStatus, subscriptionEndsAt').eq('id', accountId).single()
  if (error || !account) throw new Error(error?.message || 'account not found')
  const planTier: string = account.planTier || 'free'
  const month = viewMonth(now)
  const since = viewMonth(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (HISTORY_MONTHS - 1), 1)))

  const makers = await bannerMakers(supabase, account)
  const [banners, views, balance, settled, topups] = await Promise.all([
    makers.length
      ? allRows<{ id: string; name: string | null }>((a, b) => supabase.from('SimpleBanners').select('id, name').in('userId', makers).order('id').range(a, b))
      : [],
    loadViews(supabase, makers, planTier, since, now),
    supabase.from('view_accounts').select('topup_balance, limits_apply_from').eq('account_id', accountId).maybeSingle(),
    supabase.from('view_usage_months').select('allowance, topup_used, waived, stops_at').eq('account_id', accountId).eq('month', month).maybeSingle(),
    supabase.from('view_topups').select('created_at, amount_cents, currency, views, views_taken_back').eq('account_id', accountId).order('created_at', { ascending: false }).limit(50),
  ])
  const failed = balance.error || settled.error || topups.error
  if (failed) throw new Error(failed.message)

  const used = views.months.get(month) || 0
  const resetsOn = nextMonthStart(month)
  const perDay = dailyPace(views.days, now)
  const limit = limitFor({ ...account, planTier, limitsApplyFrom: balance.data?.limits_apply_from }, now)
  const plan = isMeteredPlan(planTier) ? planTier : null

  const summary: UsageSummary = {
    planTier, plan, ownsLifetime: ownsLifetimePro({ ...account, planTier }), used, about: views.sampled, resetsOn, limit: null,
    limitFrom: 'from' in limit ? limit.from : null, biggerThisMonth: false, fix: null, ends: planEnd({ ...account, planTier }, now),
    monthlyPace: perDay === null ? null : Math.round(perDay * DAYS_A_MONTH),
    banners: banners.map((b) => ({ id: b.id, name: b.name || 'Unnamed banner', views: views.perBanner.get(b.id) || 0 })).sort((a, b) => b.views - a.views),
    deletedBannerViews: 0,
    months: monthsBetween(since, month).map((m) => ({ month: m, views: views.months.get(m) || 0 })),
    topups: (topups.data || []).map((t) => ({
      date: t.created_at, cents: t.amount_cents, currency: t.currency, views: Number(t.views), refunded: Number(t.views_taken_back) || 0,
    })),
  }
  summary.deletedBannerViews = used - summary.banners.reduce((sum, b) => sum + b.views, 0)
  if (limit.applies && plan) {
    // The same sum the database makes (settle_view_usage), on this minute's count.
    const included = Math.max(PLAN_SETTINGS[plan].monthlyViews, Number(settled.data?.allowance) || 0)
    const waived = Number(settled.data?.waived) || 0
    const topupViews = (Number(balance.data?.topup_balance) || 0) + (Number(settled.data?.topup_used) || 0)
    const topupLeft = Math.max(0, topupViews - Math.max(0, used - included - waived))
    const available = included + waived + topupViews
    const left = Math.max(0, available - used)
    const stopsAt = PLAN_SETTINGS[plan].whenOver === 'stop' && left === 0 ? settled.data?.stops_at ?? null : null
    const status = statusFor({ used, available, stopsAt }, now)
    const daysLeft = (Date.parse(resetsOn) - now.getTime()) / 86_400_000
    summary.limit = {
      included, topupLeft, status, stopsAt,
      runsOutOn: runsOutOn(left, perDay, now, resetsOn),
      next: nextStep({ plan, banners: banners.length, left, perDay, daysLeft, status, ending: summary.ends !== null }),
    }
    summary.biggerThisMonth = included > PLAN_SETTINGS[plan].monthlyViews
  }
  if (plan && !summary.ends && (summary.limitFrom || summary.biggerThisMonth)) {
    summary.fix = cheapestFix(plan, banners.length, summary.monthlyPace ?? used)
    if (summary.limit?.next.kind === 'none' && summary.fix) summary.limit.next = summary.fix.step
  }
  // Months before the account had a banner would only be zeros.
  while (summary.months.length > 1 && summary.months[0].views === 0) summary.months.shift()
  return summary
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
}

/** Whose usage this person sees: the owner of the workspace they are in, read fresh from the database. */
export async function usageViewer(supabase: Db, userId: string): Promise<UsageViewer> {
  const own: UsageViewer = { access: 'owner', accountId: userId, ownerName: null }
  const { data: user, error } = await supabase.from('User').select('currentTeamId').eq('id', userId).single()
  if (error) throw new Error(error.message)
  if (!user?.currentTeamId) return own
  const { data: team, error: teamError } = await supabase.from('Team').select('owner_id').eq('id', user.currentTeamId).maybeSingle()
  if (teamError) throw new Error(teamError.message)
  if (!team?.owner_id || team.owner_id === userId) return own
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
  }
}

// ── Writing it down ─────────────────────────────────────────────────

/** One month of one account as the database keeps it. */
export interface SettledMonth {
  account_id: string
  month: string
  views: number
  allowance: number
  topup_used: number
  waived: number
  ran_out_at: string | null
  stops_at: string | null
}

/**
 * Counts a month's views again and lets the database work out what they used up. Gives
 * the same answer however often it runs. Null for plans without views (lifetime). A past
 * month is judged by the limits of that month, not by one that started since.
 */
export async function settleAccount(supabase: DbWithRpc, accountId: string, now: Date = new Date(), month: string = viewMonth(now)): Promise<SettledMonth | null> {
  const [{ data: account, error }, { data: extra, error: extraError }] = await Promise.all([
    supabase.from('User').select('id, planTier, currentTeamId, createdAt, upgradedAt, stripePaymentIntentId, loyaltyUpgradeEligible').eq('id', accountId).single(),
    supabase.from('view_accounts').select('limits_apply_from').eq('account_id', accountId).maybeSingle(),
  ])
  if (error || !account) throw new Error(error?.message || 'account not found')
  if (extraError) throw new Error(extraError.message)
  const planTier: string = account.planTier || 'free'
  if (!isMeteredPlan(planTier)) return null
  const views = await loadViews(supabase, await bannerMakers(supabase, account), planTier, month, now)
  const asOf = month === viewMonth(now) ? now : new Date(Date.parse(nextMonthStart(month)) - 1)
  // A bigger plan bought since doesn't reach back: a month that has a row keeps its own allowance.
  const past = month === viewMonth(now) ? null : await supabase.from('view_usage_months').select('allowance').eq('account_id', accountId).eq('month', month).maybeSingle()
  if (past?.error) throw new Error(past.error.message)
  const { data, error: settleError } = await supabase.rpc('settle_view_usage', {
    p_account_id: accountId,
    p_month: month,
    p_views: views.months.get(month) || 0,
    p_allowance: past?.data ? Number(past.data.allowance) : PLAN_SETTINGS[planTier].monthlyViews,
    p_enforce: limitFor({ ...account, planTier, limitsApplyFrom: extra?.limits_apply_from }, asOf).applies,
  })
  if (settleError) throw new Error(settleError.message)
  return (Array.isArray(data) ? data[0] : data) as SettledMonth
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
