import type { SupabaseClient } from '@supabase/supabase-js'
import type { NextRequest } from 'next/server'

/**
 * Shared by the two endpoints banner.js posts to: /api/v1/track and
 * /api/v1/consent-log. Anyone can call them, so check what comes in. But
 * browsers send with sendBeacon and never hear about a refusal, so everything a
 * banner script can send (including copies browsers saved earlier) must pass.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value)
}

/** The body as a JSON object, or null if it is too big or isn't one. sendBeacon posts it as text/plain. */
export async function readJsonObject(request: NextRequest, maxBytes: number): Promise<Record<string, unknown> | null> {
  if (Number(request.headers.get('content-length')) > maxBytes) return null
  const text = await request.text()
  if (Buffer.byteLength(text) > maxBytes) return null
  try {
    const body = JSON.parse(text)
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null
  } catch {
    return null
  }
}

/** The script sends location.pathname, cut to 200 characters. Anything that isn't a path becomes "/". */
export function cleanPagePath(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/')) return '/'
  return value.split(/[?#]/)[0].replace(/[<>"'\u0000-\u001f\u007f]/g, '').slice(0, 200)
}

export interface Plan {
  tier: string
  featureFreezeDate: string | null
}

export type BannerAccess =
  | { status: 'ok'; teamId: string | null; plans: Plan[] }
  | { status: 'unknown_user' | 'unknown_banner' | 'inactive_banner' }
  /** The database didn't answer. That says nothing about whether the request is real. */
  | { status: 'lookup_failed'; teamId: string | null; error: string }

/**
 * Browsers keep the script after a banner is switched off, and pages stay open.
 * Longer than the 25.5 hours a copy can last if clearing the CDN fails.
 */
export const SWITCHED_OFF_GRACE_MS = 48 * 60 * 60 * 1000

/** A missing row (PGRST116) is a real answer. Any other error means we don't know. */
const noAnswer = (error: { code?: string } | null) => Boolean(error && error.code !== 'PGRST116')

/**
 * Checks that the banner exists, is on and belongs to the account, and returns
 * the plans that count for it: the account's own, and the workspace owner's when
 * the account works in someone else's workspace.
 */
export async function loadBannerAccess(
  supabase: Pick<SupabaseClient, 'from'>,
  userId: string,
  bannerId: string
): Promise<BannerAccess> {
  let teamId: string | null = null
  const failed = (error: { message?: string } | null): BannerAccess =>
    ({ status: 'lookup_failed', teamId, error: error?.message || 'unknown' })

  try {
    const planOf = (id: string) => supabase
      .from('User').select('planTier, featureFreezeDate, currentTeamId').eq('id', id).single()
    const [{ data: user, error: userError }, { data: banner, error: bannerError }] = await Promise.all([
      planOf(userId),
      supabase.from('SimpleBanners').select('userId, isActive, updatedAt').eq('id', bannerId).single(),
    ])
    // A clear no from one lookup counts, even when the other one failed.
    if (!user && !noAnswer(userError)) return { status: 'unknown_user' }
    if (!noAnswer(bannerError) && banner?.userId !== userId) return { status: 'unknown_banner' }
    if (banner?.isActive === false && !(Date.now() - Date.parse(banner.updatedAt) < SWITCHED_OFF_GRACE_MS)) {
      return { status: 'inactive_banner' }
    }

    teamId = user?.currentTeamId || null
    if (!user) return failed(userError)
    if (!banner) return failed(bannerError)

    const plans: Plan[] = [{ tier: user.planTier || 'free', featureFreezeDate: user.featureFreezeDate || null }]
    if (teamId) {
      const { data: team, error: teamError } = await supabase
        .from('Team').select('owner_id').eq('id', teamId).single()
      if (noAnswer(teamError)) return failed(teamError)
      if (team?.owner_id && team.owner_id !== userId) {
        const { data: owner, error: ownerError } = await planOf(team.owner_id)
        if (noAnswer(ownerError)) return failed(ownerError)
        if (owner) plans.push({ tier: owner.planTier || 'free', featureFreezeDate: owner.featureFreezeDate || null })
      }
    }
    return { status: 'ok', teamId, plans }
  } catch (error) {
    return failed(error as Error)
  }
}
