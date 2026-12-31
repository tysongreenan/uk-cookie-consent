/** The "turn it off" link in the monthly report. Works without signing in, so it is signed. It can only turn the report off. */
import crypto from 'crypto'

const SITE = 'https://www.cookie-banner.ca'

function sign(accountId: string): string {
  const secret = process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error('NEXTAUTH_SECRET is missing')
  return crypto.createHmac('sha256', secret).update(`monthly-report-off|${accountId}`).digest('hex')
}

export const reportOffQuery = (accountId: string): string => new URLSearchParams({ a: accountId, s: sign(accountId) }).toString()

export function reportOffLinks(accountId: string): { page: string; oneClick: string } {
  const query = reportOffQuery(accountId)
  return { page: `${SITE}/monthly-report?${query}`, oneClick: `${SITE}/api/monthly-report/off?${query}` }
}

/** The account a link is for, or null when the signature isn't ours. */
export function accountFromLink(a: unknown, s: unknown): string | null {
  if (typeof a !== 'string' || typeof s !== 'string' || !a || !/^[0-9a-f]{64}$/.test(s) || !process.env.NEXTAUTH_SECRET) return null
  return crypto.timingSafeEqual(Buffer.from(s, 'hex'), Buffer.from(sign(a), 'hex')) ? a : null
}
