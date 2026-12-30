import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeRateLimit } from '@/lib/test-support/fake-rate-limit'

const h = vi.hoisted(() => ({ limiter: null as any }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ rpc: async (_: string, args: any) => ({ data: h.limiter.check_rate_limit(args), error: null }) }),
}))
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://db.invalid')
vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key')
vi.stubEnv('NEXTAUTH_SECRET', 'test-secret')

import { knownBrowserCookie, signInAllowed } from './sign-in-limit'

const attempt = (over: { email?: string; password?: string | null; address?: string; cookie?: { name: string; value: string } | null } = {}) =>
  signInAllowed({
    email: over.email ?? 'sam@example.test',
    password: over.password === undefined ? 'hash-1' : over.password,
    header: (name) => (name === 'x-forwarded-for' ? (over.address ?? '192.0.2.1') : null),
    cookie: (name) => (over.cookie?.name === name ? over.cookie.value : undefined),
  })
const used = (name: string) => [...h.limiter.hits.keys()].filter((key: string) => key.startsWith(`${name}:`)).length

beforeEach(() => {
  h.limiter = fakeRateLimit()
  vi.useRealTimers()
})

describe('known browser cookie', () => {
  const cookie = () => knownBrowserCookie('sam@example.test', 'hash-1')!
  const known = async (over: Parameters<typeof attempt>[0]) => {
    await attempt(over)
    return used('sign-in-known-browser') === 1
  }

  it('gives the browser its own limit', async () => {
    expect(await known({ cookie: cookie() })).toBe(true)
    expect(used('sign-in-account')).toBe(0)
  })

  it.each([
    ['another password', { password: 'hash-2' }],
    ['another account', { email: 'kim@example.test' }],
    ['an account without a password', { password: null }],
  ])('does not count for %s', async (_, over) => {
    expect(await known({ cookie: cookie(), ...over })).toBe(false)
  })

  it('does not count when it was changed or has run out', async () => {
    const { name, value } = cookie()
    expect(await known({ cookie: { name, value: '9' + value } })).toBe(false)
    vi.useFakeTimers({ now: Date.now() + 181 * 24 * 60 * 60 * 1000 })
    expect(await known({ cookie: { name, value } })).toBe(false)
  })
})

describe('limits', () => {
  it('stop one address after 50 tries across accounts', async () => {
    for (let n = 0; n < 50; n++) expect(await attempt({ email: `p${n}@example.test` })).toBe(true)
    expect(await attempt({ email: 'last@example.test' })).toBe(false)
  })

  it('count a block of IPv6 addresses as one', async () => {
    for (let n = 1; n <= 10; n++) await attempt({ address: `2001:db8:1:2:${n}::1` })
    expect(await attempt({ address: '2001:db8:1:2:ffff::1' })).toBe(false)
    expect(await attempt({ address: '2001:db8:1:3::1' })).toBe(true)
  })

  it('do not let blocked tries from one address count against the account', async () => {
    for (let n = 0; n < 200; n++) await attempt({ address: '203.0.113.5' })
    expect(await attempt({ address: '203.0.113.6' })).toBe(true)
  })

  it('keep no email address in the counters', async () => {
    await attempt()
    expect([...h.limiter.hits.keys()].join()).not.toContain('sam')
  })
})
