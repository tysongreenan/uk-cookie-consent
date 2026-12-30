import { getCache, waitUntil } from '@vercel/functions'
import type { SupabaseClient } from '@supabase/supabase-js'
import { PAID_WEIGHT_ACCEPT_FROM_VIEWS_30D, paidViewsLast30Days } from '@/lib/free-views'
import { loadBannerAccess, type BannerAccess } from '@/lib/visitor-endpoint'

/**
 * The lookups behind /api/v1/track and /api/v1/consent-log, remembered for a few
 * minutes in Vercel's runtime cache, which all servers share. Nearly all visitors
 * are on a handful of banners, so nearly every request asked the same questions.
 *
 * What it costs: $0.40 per million reads, $4 per million writes. So write only
 * after a miss, and never remember answers for made-up ids: a flood of those
 * would be a flood of writes.
 */

/** How long a plan or banner change can take to reach these two endpoints. */
export const REMEMBER_SECONDS = 5 * 60

async function recall<T>(key: string): Promise<T | null> {
  try {
    return ((await getCache().get(key)) as T | undefined) ?? null
  } catch {
    return null // The cache is only a shortcut: ask the database.
  }
}

function remember(key: string, value: unknown) {
  // After the answer has gone out, so nobody waits for it.
  waitUntil((async () => getCache().set(key, value, { ttl: REMEMBER_SECONDS }))().catch(() => {}))
}

/**
 * loadBannerAccess, remembered. Only a yes is remembered. `enough` says whether
 * a remembered answer will do; if not, the database is asked again, so nobody is
 * refused because of an old answer (a plan bought a minute ago).
 */
export async function getBannerAccess(
  supabase: Pick<SupabaseClient, 'from'>,
  userId: string,
  bannerId: string,
  enough: (access: Extract<BannerAccess, { status: 'ok' }>) => boolean = () => true
): Promise<BannerAccess> {
  const key = `visitor-access:v1:${userId}:${bannerId}`
  const known = await recall<BannerAccess>(key)
  if (known?.status === 'ok' && Array.isArray(known.plans) && enough(known)) return known

  const fresh = await loadBannerAccess(supabase, userId, bannerId)
  if (fresh.status === 'ok' && enough(fresh)) remember(key, fresh)
  return fresh
}

/** Is this paid banner busy enough for its events to count for 20 each? */
export async function isBusyBanner(supabase: Pick<SupabaseClient, 'from'>, userId: string, bannerId: string): Promise<boolean> {
  const key = `visitor-busy:v1:${userId}:${bannerId}`
  const known = await recall<boolean>(key)
  if (typeof known === 'boolean') return known

  const views = await paidViewsLast30Days(supabase, userId, bannerId)
  if (views === null) return false // Didn't answer. Don't remember that as "quiet".
  const busy = views >= PAID_WEIGHT_ACCEPT_FROM_VIEWS_30D
  remember(key, busy)
  return busy
}
