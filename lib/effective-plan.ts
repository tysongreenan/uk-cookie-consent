import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * The plan a user is effectively on, mirroring app/api/v1/banner.js/route.ts:
 * User -> currentTeamId -> Team.owner_id -> that owner's planTier.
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

  const { data: team } = await supabase
    .from('Team')
    .select('owner_id')
    .eq('id', user.currentTeamId)
    .single()

  if (!team?.owner_id || team.owner_id === userId) return ownTier

  const { data: teamOwner } = await supabase
    .from('User')
    .select('planTier')
    .eq('id', team.owner_id)
    .single()

  return teamOwner?.planTier || ownTier
}
