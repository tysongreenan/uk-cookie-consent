import { dangerouslyDeleteByTag } from '@vercel/functions'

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
 * Fail-soft by design: a purge failure must never fail the save. It is tried
 * twice; if both fail the edge keeps serving the previous version until
 * s-maxage expires (30 min) and the next visit refreshes it.
 */
export async function invalidateBannerCache(bannerId: string): Promise<void> {
  // Purging only exists on Vercel; locally there is no CDN cache either
  if (!process.env.VERCEL) return

  const purge = () => dangerouslyDeleteByTag(`banner-${bannerId}`)
  try {
    await purge().catch(purge)
  } catch (error) {
    console.error('[BANNER-CACHE] CDN purge failed twice (stale for up to 30 min):', error)
  }
}
