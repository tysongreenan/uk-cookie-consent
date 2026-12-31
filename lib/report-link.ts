/** The links that stop an email: "turn it off" in the monthly report, "unsubscribe" in offers. They work without signing in, so they are signed. Each can only stop its own kind. */
import crypto from 'crypto'

const SITE = 'https://www.cookie-banner.ca'

type Stops = 'monthly-report-off' | 'offers-off'

function sign(accountId: string, stops: Stops): string {
  const secret = process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error('NEXTAUTH_SECRET is missing')
  return crypto.createHmac('sha256', secret).update(`${stops}|${accountId}`).digest('hex')
}

const query = (accountId: string, stops: Stops): string => new URLSearchParams({ a: accountId, s: sign(accountId, stops) }).toString()
export const reportOffQuery = (accountId: string): string => query(accountId, 'monthly-report-off')
export const offersOffQuery = (accountId: string): string => query(accountId, 'offers-off')

export function reportOffLinks(accountId: string): { page: string; oneClick: string } {
  const signed = reportOffQuery(accountId)
  return { page: `${SITE}/monthly-report?${signed}`, oneClick: `${SITE}/api/monthly-report/off?${signed}` }
}

export function offersOffLinks(accountId: string): { page: string; oneClick: string } {
  const signed = offersOffQuery(accountId)
  return { page: `${SITE}/unsubscribe?${signed}`, oneClick: `${SITE}/api/unsubscribe?${signed}` }
}

/** The account a link is for, or null when the signature isn't ours. */
export function accountFromLink(a: unknown, s: unknown, stops: Stops = 'monthly-report-off'): string | null {
  if (typeof a !== 'string' || typeof s !== 'string' || !a || !/^[0-9a-f]{64}$/.test(s) || !process.env.NEXTAUTH_SECRET) return null
  return crypto.timingSafeEqual(Buffer.from(s, 'hex'), Buffer.from(sign(a, stops), 'hex')) ? a : null
}
