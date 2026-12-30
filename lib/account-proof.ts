/**
 * Who has shown that an account's email address is theirs.
 *
 * Signing up with a password proves nothing about the address. Google sign-in and the link in a password reset email do,
 * and both set `User.emailVerified`. An invite link does not count: whoever sends the invite can see it too.
 */

import crypto from 'crypto'
import type { SupabaseClient } from '@supabase/supabase-js'

type Account = { id: string; password: string | null; emailVerified: string | null }

/**
 * Changes whenever the password does. Each session carries the one it was made with, so a new password signs out every
 * session made before it.
 */
export function passwordMark(password: string | null | undefined): string {
  return crypto.createHash('sha256').update(password ?? '').digest('hex')
}

/** Switches off every API key of an account. False if any could not be switched off. */
export async function revokeApiKeys(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const results = await Promise.all(
    ['developer_api_keys', 'consumer_api_keys'].map((table) =>
      supabase.from(table).update({ revoked_at: new Date().toISOString() }).eq('user_id', userId).is('revoked_at', null)
    )
  )
  const failed = results.filter((result) => result.error)
  failed.forEach((result) => console.error('[AUTH] Could not switch off API keys:', result.error))
  return failed.length === 0
}

// Not a bcrypt hash, so no password matches it.
const NO_PASSWORD_WORKS = '!'

/**
 * Google has just shown that the address belongs to the person signing in. If it was never proven before, a password on
 * the account may be somebody else's: it stops working, and so do the sessions and API keys made with it.
 *
 * Banners, plan and workspaces stay. A password set after this, through "Forgot password", stays too.
 * Returns the password now on the account. Throws if any step fails, and the next try starts over, because
 * `emailVerified` is set last.
 */
export async function claimForEmailOwner(supabase: SupabaseClient, account: Account): Promise<string | null> {
  if (account.emailVerified) return account.password

  const unproven = (values: Record<string, unknown>) =>
    supabase.from('User').update(values).eq('id', account.id).is('emailVerified', null)
  // No row back means something else, such as a password reset, changed the account meanwhile. Don't undo that.
  const mustChange = async (change: PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>) => {
    const { data, error } = await change
    if (error || !data?.length) throw new Error(`Could not update the account: ${error?.message ?? 'it just changed'}`)
  }
  const proven = { password: null, emailVerified: new Date().toISOString() }

  if (!account.password) {
    await mustChange(unproven(proven).is('password', null).select('id'))
    return null
  }

  // Before the keys, so no session made with the old password can add a new key.
  await mustChange(unproven({ password: NO_PASSWORD_WORKS }).select('id'))
  if (!(await revokeApiKeys(supabase, account.id))) throw new Error('Could not switch off API keys')
  await mustChange(unproven(proven).eq('password', NO_PASSWORD_WORKS).select('id'))
  // Again, for a key that was being made while the password was switched off.
  await revokeApiKeys(supabase, account.id)
  return null
}
