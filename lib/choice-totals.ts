/** How many visitors accepted and declined, per month. Read from the daily totals we already keep. */
import type { SupabaseClient } from '@supabase/supabase-js'
import { FULL_COUNT_UNTIL, SAMPLE_PAID_ABOVE_VIEWS_30D, viewMonth } from '@/lib/free-views'
import { hasProFeatures } from '@/lib/plan-restrictions'
import { allRows, bannerMakers } from '@/lib/plan-usage'

/** This month and the five before it. */
export const CHOICE_MONTHS = 6

export interface ChoiceTotals {
  /** Newest first, this month always in it. */
  months: { month: string; accepted: number; declined: number }[]
  /** Busy banners report one visitor in 20, so their numbers are close, not exact. */
  about: boolean
}

export async function loadChoiceTotals(
  supabase: Pick<SupabaseClient, 'from'>,
  account: { id: string; planTier: string; currentTeamId?: string | null },
  now: Date = new Date(),
): Promise<ChoiceTotals> {
  const months = Array.from({ length: CHOICE_MONTHS }, (_, ago) => viewMonth(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - ago, 1))))
  const totals = new Map(months.map((month) => [month, { month, accepted: 0, declined: 0 }]))
  const makers = await bannerMakers(supabase, account)
  const rows = makers.length
    ? await allRows<{ banner_id: string; date: string; impressions: number; accepts: number; rejects: number }>((from, to) =>
        supabase.from('banner_stats').select('banner_id, date, impressions, accepts, rejects')
          .in('user_id', makers).gte('date', months[CHOICE_MONTHS - 1]).order('date').order('banner_id').order('user_id').range(from, to))
    : []

  const bannerViews = new Map<string, number>()
  for (const row of rows) {
    const month = `${String(row.date).slice(0, 7)}-01`
    const total = totals.get(month)
    if (!total) continue
    total.accepted += Number(row.accepts) || 0
    total.declined += Number(row.rejects) || 0
    const key = `${row.banner_id} ${month}`
    bannerViews.set(key, (bannerViews.get(key) || 0) + (Number(row.impressions) || 0))
  }
  const sampledFrom = hasProFeatures(account.planTier) ? SAMPLE_PAID_ABOVE_VIEWS_30D : FULL_COUNT_UNTIL
  const list = months.map((month) => totals.get(month)!)
  // Months before the first choice would only be zeros.
  while (list.length > 1 && !list[list.length - 1].accepted && !list[list.length - 1].declined) list.pop()
  return { months: list, about: Array.from(bannerViews.values()).some((views) => views >= sampledFrom) }
}
