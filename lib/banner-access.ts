import type { SupabaseClient } from '@supabase/supabase-js'

import { getUserTeamRole } from '@/lib/team-permissions'
import { hasTeamPermission, type TeamRole } from '@/types'

export interface BannerAccessScope {
  userIds: string[]
  /** True when the requester is an active member of currentTeamId */
  isTeamWorkspace: boolean
  /** The requester's role in currentTeamId, read from the database. Null outside a team. */
  role: TeamRole | null
}

/**
 * Returns user IDs whose banners the requester may access.
 * Personal workspace: own banners only.
 * Team workspace: all team members' banners, only if requester is still a member.
 */
export async function getBannerAccessScope(
  supabase: SupabaseClient,
  userId: string,
  currentTeamId: string | null | undefined
): Promise<BannerAccessScope> {
  if (!currentTeamId) {
    return { userIds: [userId], isTeamWorkspace: false, role: null }
  }

  const role = await getUserTeamRole(userId, currentTeamId)
  if (!role) {
    return { userIds: [userId], isTeamWorkspace: false, role: null }
  }

  const { data: members, error } = await supabase
    .from('TeamMember')
    .select('user_id')
    .eq('team_id', currentTeamId)

  if (error) {
    console.error('Error fetching team members for banner access:', error)
    return { userIds: [userId], isTeamWorkspace: false, role: null }
  }

  const ids = members?.map((m) => m.user_id).filter(Boolean) ?? []
  return {
    userIds: ids.length > 0 ? ids : [userId],
    isTeamWorkspace: true,
    role,
  }
}

/** @deprecated Use getBannerAccessScope — kept for call sites that only need IDs */
export async function getAccessibleUserIds(
  supabase: SupabaseClient,
  userId: string,
  currentTeamId: string | null | undefined
): Promise<string[]> {
  const scope = await getBannerAccessScope(supabase, userId, currentTeamId)
  return scope.userIds
}

export type BannerChangeAccess =
  | { ok: true; banner: { id: string; userId: string } }
  | { ok: false; status: 403 | 404; error: string }

/**
 * Finds a banner the requester wants to change and checks they may.
 * Their own banner: always. A teammate's: only when their role in the current
 * workspace allows it (see TEAM_PERMISSIONS).
 */
export async function getBannerForChange(
  supabase: SupabaseClient,
  bannerId: string,
  userId: string,
  currentTeamId: string | null | undefined,
  permission: 'edit' | 'delete'
): Promise<BannerChangeAccess> {
  const { userIds, role } = await getBannerAccessScope(supabase, userId, currentTeamId)

  const { data: banner } = await supabase
    .from('SimpleBanners')
    .select('id, userId')
    .eq('id', bannerId)
    .in('userId', userIds)
    .single()

  if (!banner) {
    return { ok: false, status: 404, error: 'Banner not found' }
  }

  if (banner.userId !== userId && !(role && hasTeamPermission(role, permission))) {
    return {
      ok: false,
      status: 403,
      error:
        role === 'editor'
          ? "Editors can't delete a teammate's banner. Ask a workspace owner or admin to delete it."
          : "You have view-only access in this workspace, so you can't change a teammate's banner. Ask a workspace owner or admin for edit access.",
    }
  }

  return { ok: true, banner }
}
