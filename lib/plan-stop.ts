import type { SupabaseClient } from '@supabase/supabase-js'
import { PLAN_SETTINGS, isMeteredPlan, newPricingOn } from '@/lib/plan-settings'
import { isoDay } from '@/lib/usage-math'

/** Give up on the check after this: a slow database must not hold up a banner. */
const CHECK_TIMEOUT_MS = 1500

/**
 * Has this banner stopped because its views are used up?
 *
 * Answers yes only when every part is certain: the new pricing is on, both the banner's
 * maker and the workspace owner are on a plan that can stop (`whenOver` in the settings:
 * only Free), and the hourly job wrote a stop time that has passed for the period we are in
 * (it does that only after the "used up" email went out). Any other plan, an error, a
 * slow answer or a missing row all mean no.
 */
export async function isBannerStopped(
  supabase: Pick<SupabaseClient, 'from'>,
  account: { id: string; tiers: (string | null | undefined)[] },
  now: Date = new Date(),
): Promise<boolean> {
  if (!newPricingOn(now)) return false
  const canStop = (tier: string) => isMeteredPlan(tier) && PLAN_SETTINGS[tier].whenOver === 'stop'
  if (!account.tiers.every((tier) => canStop(tier || 'free'))) return false
  try {
    const { data, error } = await supabase
      .from('view_periods')
      .select('stops_at')
      .eq('account_id', account.id)
      .lte('starts_on', isoDay(now))
      .gt('ends_on', isoDay(now))
      .not('stops_at', 'is', null)
      .order('stops_at')
      .limit(1)
      .abortSignal(AbortSignal.timeout(CHECK_TIMEOUT_MS))
      .maybeSingle()
    if (error || !data?.stops_at) return false
    return Date.parse(data.stops_at) <= now.getTime()
  } catch {
    return false
  }
}

/** What a page gets instead of the banner. Says so in the console; the owner has had emails. */
export const STOPPED_MESSAGE =
  'console.warn("[Cookie Banner] This banner has stopped because its plan\'s views are used up. ' +
  'Visitors are not being asked for consent. Add views or change plan at https://cookie-banner.ca/dashboard/usage and it comes back.");'

// Browsers may keep "stopped" for 10 minutes and the CDN for 5, so a banner is back
// everywhere within 10 minutes of a top-up. Shorter would mean a request on nearly
// every page view of a busy site. The CDN copy never outlives the month.
export const STOPPED_BROWSER_CACHE = 'public, max-age=600'
export function stoppedCdnCache(now: Date = new Date()): string {
  const nextMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
  const secondsLeft = Math.max(1, Math.floor((nextMonth - now.getTime()) / 1000))
  return `public, s-maxage=${Math.min(300, secondsLeft)}`
}
