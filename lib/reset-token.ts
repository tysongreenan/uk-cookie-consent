import crypto from 'crypto'

const HASHED = 'sha256:'

/** What the database keeps for a reset link. The code itself is only in the email. */
export function hashResetToken(token: string): string {
  return HASHED + crypto.createHash('sha256').update(token).digest('hex')
}

/**
 * Links emailed before codes were hashed are stored as they are, and still work until they run out an hour later. That
 * line can go any time after the first day this is live.
 */
export function resetTokenMatches(stored: string | null, token: string): boolean {
  if (!stored) return false
  const expected = Buffer.from(stored)
  const given = Buffer.from(stored.startsWith(HASHED) ? hashResetToken(token) : token)
  return expected.length === given.length && crypto.timingSafeEqual(expected, given)
}
