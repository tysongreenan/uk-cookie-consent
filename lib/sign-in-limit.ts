/**
 * How many password tries an account and an address get.
 *
 * Tries from new browsers share one limit per account. A browser that has signed in before (or has just reset the
 * password) has its own, so tries by strangers never use up the customer's.
 */

import crypto from 'crypto'
import { passwordMark } from '@/lib/account-proof'
import { RateLimit } from '@/lib/rate-limit'

// If the counters can't be reached these let people through, like most limits here: the sign-in itself needs the same
// database, and a broken counter must not keep every customer out.
const perAddress = new RateLimit({ name: 'sign-in-address', windowMs: 15 * 60 * 1000, maxRequests: 50 })
const perAccountAndAddress = new RateLimit({ name: 'sign-in-account-address', windowMs: 15 * 60 * 1000, maxRequests: 10 })
// More than one address can use up in an hour on its own.
const perAccount = new RateLimit({ name: 'sign-in-account', windowMs: 60 * 60 * 1000, maxRequests: 100 })
const perKnownBrowser = new RateLimit({ name: 'sign-in-known-browser', windowMs: 15 * 60 * 1000, maxRequests: 20 })

/** The error the sign-in page looks for. */
export const TOO_MANY_TRIES = 'TooManyAttempts'

const hash = (text: string) => crypto.createHash('sha256').update(text).digest('hex')

function addressOf(header: (name: string) => string | null | undefined): string {
  const ip = header('x-forwarded-for')?.split(',')[0]?.trim() || header('x-real-ip') || 'unknown'
  // One home or phone gets a whole block of IPv6 addresses, so count the block.
  return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip
}

export async function signInAllowed(input: {
  email: string
  /** The stored hash. Null when there is no such account, or it has no password. */
  password: string | null
  header: (name: string) => string | null | undefined
  cookie: (name: string) => string | undefined
}): Promise<boolean> {
  const account = hash(input.email).slice(0, 32)
  if (isKnownBrowser(input)) return (await perKnownBrowser.checkKey(account)).allowed

  const address = addressOf(input.header)
  // In this order, so tries that are already blocked don't count against the account.
  return (
    (await perAddress.checkKey(address)).allowed &&
    (await perAccountAndAddress.checkKey(`${account}:${address}`)).allowed &&
    (await perAccount.checkKey(account)).allowed
  )
}

const KNOWN_FOR_SECONDS = 180 * 24 * 60 * 60

const cookieName = (email: string) => `cb-known-browser-${hash(email).slice(0, 16)}`

// Includes the password, so a browser is only known while the password it used is still the current one.
const sign = (email: string, password: string, expires: string) =>
  crypto
    .createHmac('sha256', process.env.NEXTAUTH_SECRET || '')
    .update(['known-browser', email, passwordMark(password), expires].join('|'))
    .digest('hex')

/** The cookie that marks this browser as one the account has used. Null without a secret to sign it with. */
export function knownBrowserCookie(email: string, password: string) {
  if (!process.env.NEXTAUTH_SECRET) return null
  const expires = String(Math.floor(Date.now() / 1000) + KNOWN_FOR_SECONDS)
  return {
    name: cookieName(email),
    value: `${expires}.${sign(email, password, expires)}`,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth',
    maxAge: KNOWN_FOR_SECONDS,
  }
}

function isKnownBrowser(input: { email: string; password: string | null; cookie: (name: string) => string | undefined }) {
  const [expires, signature] = (input.cookie(cookieName(input.email)) ?? '').split('.')
  if (!process.env.NEXTAUTH_SECRET || !input.password || !signature) return false
  if (!(Number(expires) > Date.now() / 1000)) return false
  const expected = Buffer.from(sign(input.email, input.password, expires))
  const given = Buffer.from(signature)
  return expected.length === given.length && crypto.timingSafeEqual(expected, given)
}
