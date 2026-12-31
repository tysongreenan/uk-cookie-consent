/**
 * The free 7-day traffic check: a new free account gets one email, ever, with its real
 * number of views and the plan that fits. The hourly job sends it (lib/usage-job.ts), the
 * words are in lib/plan-emails.ts.
 *
 * Off until TRAFFIC_CHECK_FROM=YYYY-MM-DD holds a day that has come. Only accounts whose
 * first view ever is on or after that day take part, so nobody from before gets a surprise.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { sendEmail } from '@/lib/email'
import { trafficCheckEmail } from '@/lib/plan-emails'
import { once } from '@/lib/plan-notices'
import { PLAN_SETTINGS, cheapestPlan, trafficCheckFrom, type MeteredPlan } from '@/lib/plan-settings'
import { allRows, bannerMakers } from '@/lib/plan-usage'
import { MIN_EXTRA_CHOICE_SHARE, SPIKE_RATIO, addDays, type Day } from '@/lib/traffic-spike'
import type { AccountRow } from '@/lib/usage-job'
import { isoDay, parseTime, plansAbove } from '@/lib/usage-math'

type Db = Pick<SupabaseClient, 'from' | 'rpc'>

const KIND = 'traffic-check'
/** One per account, ever: the period never changes. */
const PERIOD = 'first'
/** Not an email: the row that says an account wants no more offers. Kept with the notices so it needs no table of its own. */
const UNSUBSCRIBED = 'unsubscribed'
const OFFERS = 'offers'

const WEEK = 7
/** Fewer views than this in a week is somebody trying it out, not a site. */
const MIN_VIEWS = 10
/** A closed weekend is normal. Longer without a view means it wasn't really live yet. */
const MAX_QUIET_DAYS = 2
/** An email that had to wait still goes out this long after the week. Later it is old news. */
const LATE_DAYS = 14
/** Hours (UTC) to look: morning in North America, and three more tries. Yesterday's last late counts are in by then. */
const FROM_HOUR = 14
const TO_HOUR = 18
const DAY_MS = 86_400_000
/** Extra views that look like bots only matter from half a free month up, as in countedDays. */
const MIN_BOT_VIEWS = PLAN_SETTINGS.free.monthlyViews / 2

// ── The week ────────────────────────────────────────────────────────

export interface Week { /** First of the seven whole days. */ start: string; /** All seven, also those without views. */ days: Day[]; /** False while it still runs. */ done: boolean }

/**
 * Seven whole days, starting the day after the first view: that first day is only part of
 * one. When those days turn out to be a test, or have a long gap, the week starts over at
 * the next day with views. Null when there are no views yet.
 */
export function findWeek(days: Day[], today: string): Week | null {
  const byDate = new Map(days.map((d) => [d.date, d]))
  for (const { date } of days.filter((d) => d.views > 0 && d.date <= today).sort((a, b) => (a.date < b.date ? -1 : 1))) {
    const start = addDays(date, 1)
    const week = Array.from({ length: WEEK }, (_, i) => byDate.get(addDays(start, i)) ?? { date: addDays(start, i), views: 0, choices: 0 })
    const gone = week.filter((d) => d.date < today)
    let quiet = 0
    const longGap = gone.some((d) => (quiet = d.views ? 0 : quiet + 1) > MAX_QUIET_DAYS)
    if (longGap) continue
    if (gone.length < WEEK) return { start, days: week, done: false }
    if (week.reduce((sum, d) => sum + d.views, 0) >= MIN_VIEWS) return { start, days: week, done: true }
  }
  return null
}

export interface TrafficResult {
  /** First and last day. */
  from: string
  to: string
  /** Every view of the week, as counted against the plan. */
  views: number
  /** The part of it that looks like bots, on these days. */
  bots: number
  botDays: string[]
  /** About how many views a month, bots left out, rounded to what the email shows. Null: too many bots to say. */
  monthly: number | null
  /** The smallest plan that includes that. Free when we can't say. */
  plan: MeteredPlan
  /** A smaller plan with extra views costs less. */
  cheaper: MeteredPlan | null
}

const median = (values: number[]) => [...values].sort((a, b) => a - b).slice(2, 4).reduce((a, b) => a + b, 0) / 2

/**
 * What the week says. A new banner has no history, so its normal day is the middle of the
 * other six (lib/traffic-spike.ts needs a week before the day it looks at). Same idea: a
 * jump in views without more accepts and declines isn't people.
 */
export function readWeek(week: Week, banners: number): TrafficResult {
  const sum = (key: 'views' | 'choices') => week.days.reduce((total, d) => total + d[key], 0)
  const views = sum('views')
  const base = { from: week.days[0].date, to: week.days[WEEK - 1].date, views }
  let bots = 0
  const botDays: string[] = []
  for (const day of week.days) {
    const others = week.days.filter((d) => d !== day)
    const normal = median(others.map((d) => d.views))
    const extra = day.views - normal
    const extraChoices = day.choices - median(others.map((d) => d.choices))
    if (day.views < normal * SPIKE_RATIO || extra < MIN_BOT_VIEWS || extraChoices >= extra * MIN_EXTRA_CHOICE_SHARE) continue
    bots += Math.round(extra)
    botDays.push(day.date)
  }
  // What is left has hardly any choices either: a flood that lasted most of the week.
  const left = views - bots
  if (left >= MIN_BOT_VIEWS && sum('choices') < left * MIN_EXTRA_CHOICE_SHARE) {
    return { ...base, bots: views, botDays: [], monthly: null, plan: 'free', cheaper: null }
  }
  const monthly = Number(((left * 30) / WEEK).toPrecision(2))
  const plans: MeteredPlan[] = ['free', ...plansAbove('free', banners)]
  const plan = plans.find((p) => PLAN_SETTINGS[p].monthlyViews >= monthly) ?? plans[plans.length - 1]
  const cheapest = cheapestPlan(monthly, plans)
  return { ...base, bots, botDays, monthly, plan, cheaper: cheapest === plan ? null : cheapest }
}

// ── Who takes part ──────────────────────────────────────────────────

interface Account { id: string; email: string | null; name: string | null; planTier: string | null; currentTeamId: string | null; upgradedAt: string | null; stripeSubscriptionId: string | null; stripePaymentIntentId: string | null; loyaltyUpgradeEligible: boolean | null }

/** The account when it is on Free and never paid us, and whose banners count for it. */
async function freeAccount(supabase: Db, id: string): Promise<{ account: Account; makers: string[] } | null> {
  const { data, error } = await supabase.from('User')
    .select('id, email, name, planTier, currentTeamId, upgradedAt, stripeSubscriptionId, stripePaymentIntentId, loyaltyUpgradeEligible').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  const account = data as Account | null
  if (!account || (account.planTier || 'free') !== 'free' || account.upgradedAt || account.stripeSubscriptionId || account.stripePaymentIntentId || account.loyaltyUpgradeEligible) return null
  const makers = await bannerMakers(supabase, account)
  return makers.length ? { account, makers } : null
}

/** The account's week, all its banners together, or null for one that had views before the check existed. */
async function loadWeek(supabase: Db, makers: string[], now: Date): Promise<Week | null> {
  const from = isoDay(trafficCheckFrom(now)!)
  const [before, monthly] = await Promise.all([
    supabase.from('banner_stats').select('date').in('user_id', makers).lt('date', from).gt('impressions', 0).limit(1),
    // Free views were only counted per month before the new pricing.
    supabase.from('free_view_counts').select('month').in('user_id', makers).gt('views', 0).limit(1),
  ])
  const failed = before.error || monthly.error
  if (failed) throw new Error(failed.message)
  if (before.data?.length || monthly.data?.length) return null
  const rows = await allRows<{ date: string; impressions: number; accepts: number; rejects: number; dismisses: number }>((a, b) =>
    supabase.from('banner_stats').select('user_id, banner_id, date, impressions, accepts, rejects, dismisses')
      .in('user_id', makers).gte('date', from).order('date').order('banner_id').order('user_id').range(a, b))
  const days = new Map<string, Day>()
  for (const row of rows) {
    const date = String(row.date).slice(0, 10)
    const day = days.get(date) ?? { date, views: 0, choices: 0 }
    // Closing the banner is something people do too, and bots don't.
    const choices = (Number(row.accepts) || 0) + (Number(row.rejects) || 0) + (Number(row.dismisses) || 0)
    days.set(date, { date, views: day.views + (Number(row.impressions) || 0), choices: day.choices + choices })
  }
  return findWeek(Array.from(days.values()), isoDay(now))
}

// ── Sending it ──────────────────────────────────────────────────────

/** Accounts that got their traffic check in the last 24 hours. Their other notices wait. */
export async function checkedLately(supabase: Db, now: Date): Promise<Set<string>> {
  if (!trafficCheckFrom(now)) return new Set()
  const { data, error } = await supabase.from('plan_notices').select('account_id').eq('kind', KIND).gte('sent_at', new Date(now.getTime() - DAY_MS).toISOString())
  if (error) throw new Error(error.message)
  return new Set((data || []).map((row) => row.account_id))
}

/** Free accounts that may be ready. Which of them are is worked out one by one. `rows`: everyone with views this month. */
export async function trafficChecksDue(supabase: Db, rows: AccountRow[], now: Date): Promise<AccountRow[]> {
  if (!trafficCheckFrom(now) || now.getUTCHours() < FROM_HOUR || now.getUTCHours() >= TO_HOUR) return []
  // It suggests a plan, so by law it needs our mailing address (lib/email-footer.ts).
  if (!process.env.BUSINESS_ADDRESS?.trim()) throw new Error('BUSINESS_ADDRESS is not set, so no traffic checks are sent')
  const free = rows.filter((row) => (row.plan_tier || 'free') === 'free' && row.email && !row.owns_lifetime && !row.has_subscription && !row.upgraded_at)
  if (!free.length) return []
  const [done, off] = await Promise.all([
    allRows<{ account_id: string }>((a, b) => supabase.from('plan_notices').select('account_id').in('kind', [KIND, UNSUBSCRIBED]).not('sent_at', 'is', null).order('account_id').order('kind').range(a, b)),
    // Someone who turned off the one other email we send without being asked doesn't want this one.
    allRows<{ account_id: string }>((a, b) => supabase.from('view_accounts').select('account_id').not('monthly_report_off_at', 'is', null).order('account_id').range(a, b)),
  ])
  const skip = new Set([...done, ...off].map((row) => row.account_id))
  // Newest first: older accounts mostly had views before the check existed, so they wait when time runs out.
  return free.filter((row) => !skip.has(row.account_id)).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
}

/** Returns how many emails were sent: 1, or 0 when it isn't time or not for them. */
export async function sendTrafficCheck(supabase: Db, { account_id }: Pick<AccountRow, 'account_id'>, now: Date): Promise<number> {
  const found = await freeAccount(supabase, account_id)
  if (!found?.account.email) return 0
  const week = await loadWeek(supabase, found.makers, now)
  if (!week?.done || week.days[WEEK - 1].date < addDays(isoDay(now), -LATE_DAYS)) return 0
  if (await hearsAboutViews(supabase, account_id, now)) return 0
  const banners = await allRows<{ id: string }>((a, b) => supabase.from('SimpleBanners').select('id').in('userId', found.makers).order('id').range(a, b))
  const { email, name } = found.account
  return once(supabase, account_id, KIND, PERIOD, () => {
    const { subject, text, html, headers } = trafficCheckEmail(readWeek(week, banners.length), account_id, name)
    return sendEmail({ to: email, subject, text, html, headers })
  })
}

/** Another email about views went out in the last 24 hours, or the banner is off or about to be. */
async function hearsAboutViews(supabase: Db, account_id: string, now: Date): Promise<boolean> {
  const [heard, stops] = await Promise.all([
    supabase.from('plan_notices').select('kind').eq('account_id', account_id).gte('sent_at', new Date(now.getTime() - DAY_MS).toISOString()).limit(1),
    supabase.from('view_periods').select('stops_at').eq('account_id', account_id).gt('ends_on', isoDay(now)).not('stops_at', 'is', null),
  ])
  const failed = heard.error || stops.error
  if (failed) throw new Error(failed.message)
  return Boolean(heard.data?.length) || (stops.data || []).some((row) => (parseTime(row.stops_at)?.getTime() ?? Infinity) < now.getTime() + DAY_MS)
}

// ── Unsubscribing ───────────────────────────────────────────────────

/** Null when the account is gone. */
export async function offersSetting(supabase: Pick<SupabaseClient, 'from'>, accountId: string): Promise<{ on: boolean } | null> {
  const [user, off] = await Promise.all([
    supabase.from('User').select('id').eq('id', accountId).maybeSingle(),
    supabase.from('plan_notices').select('account_id').match({ account_id: accountId, kind: UNSUBSCRIBED, period: OFFERS }).maybeSingle(),
  ])
  if (user.error || off.error) throw new Error((user.error || off.error)!.message)
  return user.data ? { on: !off.data } : null
}

/** No more emails that suggest a plan. Notices about their own limit still come: those are part of the service. */
export async function stopOffers(supabase: Pick<SupabaseClient, 'from'>, accountId: string): Promise<void> {
  const { error } = await supabase.from('plan_notices')
    .upsert({ account_id: accountId, kind: UNSUBSCRIBED, period: OFFERS, sent_at: new Date().toISOString() }, { onConflict: 'account_id,kind,period' })
  if (error) throw new Error(error.message)
}

// ── In the dashboard ────────────────────────────────────────────────

/** "Day 3 of 7". Day 0 is the day of the first view: the seven whole days start tomorrow. */
export interface TrafficProgress { day: number; views: number }

/** How the week is going, or null when there is none running or no email will follow. */
export async function trafficProgress(supabase: Db, accountId: string, now: Date = new Date()): Promise<TrafficProgress | null> {
  if (!trafficCheckFrom(now)) return null
  const found = await freeAccount(supabase, accountId)
  if (!found?.account.email) return null
  const [heard, extra] = await Promise.all([
    supabase.from('plan_notices').select('kind').eq('account_id', accountId).in('kind', [KIND, UNSUBSCRIBED]).limit(1),
    supabase.from('view_accounts').select('monthly_report_off_at').eq('account_id', accountId).maybeSingle(),
  ])
  if (heard.error || extra.error) throw new Error((heard.error || extra.error)!.message)
  if (heard.data?.length || extra.data?.monthly_report_off_at) return null
  const week = await loadWeek(supabase, found.makers, now)
  if (!week || week.done) return null
  const today = isoDay(now)
  const day = week.days.findIndex((d) => d.date === today) + 1
  return { day, views: week.days.slice(0, day).reduce((sum, d) => sum + d.views, 0) }
}
