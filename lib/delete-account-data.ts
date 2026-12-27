type DeleteResult = { error: { message?: string } | null }

type TableDelete = {
  delete: () => { eq: (column: string, value: string) => PromiseLike<DeleteResult> }
}

export type AccountDeleteClient = {
  from: (table: string) => TableDelete
}

/**
 * Hosted banners live in SimpleBanners. ConsentBanner, Project and UserLogo deletes
 * are leftover-only and must not block account removal if those tables are gone.
 * `failed` is the step it stopped at.
 */
export async function deleteAccountOwnedRows(
  supabase: AccountDeleteClient,
  userId: string,
): Promise<{ failed?: 'banners' | 'memberships' | 'account' }> {
  const { error: bannersError } = await supabase
    .from('SimpleBanners')
    .delete()
    .eq('userId', userId)

  if (bannersError) {
    console.error('[DELETE ACCOUNT] Banners not deleted:', bannersError.message)
    return { failed: 'banners' }
  }

  const leftoverConsent = await supabase.from('ConsentBanner').delete().eq('userId', userId)
  if (leftoverConsent.error) {
    console.error('Leftover ConsentBanner delete skipped:', leftoverConsent.error)
  }

  const leftoverProjects = await supabase.from('Project').delete().eq('userId', userId)
  if (leftoverProjects.error) {
    console.error('Leftover Project delete skipped:', leftoverProjects.error)
  }

  const leftoverLogos = await supabase.from('UserLogo').delete().eq('userId', userId)
  if (leftoverLogos.error) {
    console.error('Leftover UserLogo delete skipped:', leftoverLogos.error)
  }

  // These go with the account anyway. But in their own workspace a person is "invited by"
  // themselves, and the database may blank that first, which runs a trigger that can fail.
  // Deleting the row doesn't run it.
  const { error: membershipsError } = await supabase
    .from('TeamMember')
    .delete()
    .eq('user_id', userId)

  if (membershipsError) {
    console.error('[DELETE ACCOUNT] Memberships not deleted:', membershipsError.message)
    return { failed: 'memberships' }
  }

  const { error: userError } = await supabase
    .from('User')
    .delete()
    .eq('id', userId)

  if (userError) {
    console.error('[DELETE ACCOUNT] Account not deleted:', userError.message)
    return { failed: 'account' }
  }

  return {}
}
