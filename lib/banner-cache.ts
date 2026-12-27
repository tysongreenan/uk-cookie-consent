import { dangerouslyDeleteByTag } from '@vercel/functions'

const PURGE_TIMEOUT_MS = 3000

/**
 * CDN cache purge for banner scripts.
 *
 * (This file previously held the in-memory banner cache, which was removed:
 * per-instance memory can't be invalidated across serverless instances and
 * caused stale banners. Nothing imported it anymore. Today banner.js is cached
 * on Vercel's CDN — see app/api/v1/banner.js/route.ts — and every cached
 * response carries a `banner-<id>` cache tag so it can be purged on demand.)
 *
 * Purge the CDN-cached banner script for a banner. All geo/GPC variants share
 * the same cache tag, so one call clears every variant worldwide. Called after
 * any banner write (update, toggle, delete) so edits reach new page loads
 * within seconds instead of waiting out the CDN s-maxage.
 *
 * Deletes the copies rather than marking them stale (`invalidateByTag`): a
 * stale copy is still served once more, so the owner's first look at their own
 * site after saving showed the old banner.
 *
 * Fail-soft by design: a purge failure must never fail or hold up the save. It is
 * tried twice, 3 seconds at most each time. If both fail the edge keeps serving
 * the previous version until s-maxage expires (30 min) and the next visit
 * refreshes it, or for up to a day if the database is down by then.
 */
export async function invalidateBannerCache(bannerId: string): Promise<void> {
  // Purging only exists on Vercel; locally there is no CDN cache either
  if (!process.env.VERCEL) return

  // Async, so that a call that throws straight away is tried again too.
  const purge = async () => {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      await Promise.race([
        dangerouslyDeleteByTag(`banner-${bannerId}`),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('no answer from the CDN')), PURGE_TIMEOUT_MS)
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  try {
    await purge().catch(purge)
  } catch (error) {
    console.error('[BANNER-CACHE] CDN purge failed twice (old version stays for 30 min or more):', error)
  }
}
