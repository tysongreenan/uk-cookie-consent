import type { SupabaseClient } from '@supabase/supabase-js'
import { getWorkspace } from '@/lib/team-permissions'

/**
 * The plan a user is effectively on, mirroring app/api/v1/banner.js/route.ts:
 * User -> currentTeamId -> Team.owner_id -> that owner's planTier, while they are a member.
 *
 * Team lookups only happen when the user's own tier is 'free', so the common
 * case (a directly paying user) stays one query. No caching: serverless.
 * Returns 'free' if the user can't be read.
 */
export async function getEffectivePlanTier(
  supabase: Pick<SupabaseClient, 'from'>,
  userId: string
): Promise<string> {
  const { data: user, error } = await supabase
    .from('User')
    .select('planTier, currentTeamId')
    .eq('id', userId)
    .single()

  if (error || !user) return 'free'

  const ownTier = user.planTier || 'free'
  if (ownTier !== 'free' || !user.currentTeamId) return ownTier

  const workspace = await getWorkspace(userId, user.currentTeamId, supabase).catch(() => null)
  if (!workspace || workspace.ownerId === userId) return ownTier

  const { data: teamOwner } = await supabase
    .from('User')
    .select('planTier')
    .eq('id', workspace.ownerId)
    .single()

  return teamOwner?.planTier || ownTier
}
