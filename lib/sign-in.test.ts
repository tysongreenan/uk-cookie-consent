import bcrypt from 'bcryptjs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeRateLimit } from '@/lib/test-support/fake-rate-limit'
import { fakeSupabase } from '@/lib/test-support/fake-supabase'

// Signing in with a password and with Google, and how long a session lasts, against a fake database.
const h = vi.hoisted(() => ({
  tables: {} as Record<string, any[]>,
  browser: new Map<string, string>(),
  limiter: null as any,
  failOn: null as null | string,
  // Runs once, when the next API key switch-off starts: something else happening at the same moment.
  meanwhile: null as null | (() => void),
}))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      const query = fakeSupabase(h.tables).from(table)
      if (table === h.failOn) {
        const down = { data: null, error: { message: 'down' } }
        query.single = async () => down
        query.then = (done: any) => done(down)
      }
      if (table === 'developer_api_keys' && h.meanwhile) {
        const { then } = query
        query.then = (done: any) => {
          const result = then((r: any) => (h.meanwhile?.(), (h.meanwhile = null), r))
          return result.then(done)
        }
      }
      return query
    },
    rpc: (name: string, args: any) =>
      fakeSupabase(h.tables, { check_rate_limit: h.limiter.check_rate_limit }).rpc(name, args),
  }),
}))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (h.browser.has(name) ? { name, value: h.browser.get(name) } : undefined),
    set: ({ name, value }: { name: string; value: string }) => void h.browser.set(name, value),
  }),
}))
vi.mock('@/lib/audit-log', () => ({ logActivity: vi.fn(), AuditAction: {} }))
vi.mock('@/lib/posthog-server', () => ({ capturePlanned: vi.fn(), identityForUser: async () => ({ distinctId: 'sam' }) }))

vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://db.invalid')
vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key')
vi.stubEnv('NEXTAUTH_SECRET', 'test-secret')

import { authOptions } from './auth'

const EMAIL = 'sam@example.test'
const PASSWORD = 'First-pass-1'
const HASH = bcrypt.hashSync(PASSWORD, 4)
const callbacks = authOptions.callbacks as any
const authorize = (authOptions.providers.find((p) => p.id === 'credentials') as any).options.authorize

const withPassword = (password = PASSWORD, address = '192.0.2.1') =>
  authorize({ email: EMAIL, password }, { headers: { 'x-forwarded-for': address } })

async function passwordSession() {
  const user = await withPassword()
  return user && callbacks.jwt({ token: { email: EMAIL }, user })
}

async function withGoogle(profile: Record<string, unknown> = { email_verified: true }) {
  const user = { id: 'google-id', email: EMAIL, name: 'Sam' }
  const allowed = await callbacks.signIn({ user, account: { provider: 'google' }, profile })
  return allowed ? callbacks.jwt({ token: { email: EMAIL }, user }) : null
}

/** What NextAuth does with a session cookie on each request. An error there means signed out. */
const stillSignedIn = (session: any) =>
  callbacks.jwt({ token: { ...session } }).then(() => true, () => false)

const account = () => h.tables.User[0]
const activeKeys = () =>
  [...h.tables.developer_api_keys, ...h.tables.consumer_api_keys].filter((key) => !key.revoked_at).length

beforeEach(() => {
  h.browser = new Map()
  h.limiter = fakeRateLimit()
  h.failOn = null
  h.meanwhile = null
  h.tables = {
    User: [{ id: 'sam', email: EMAIL, name: 'Sam', password: HASH, emailVerified: null, currentTeamId: 'team-sam', planTier: 'pro_annual' }],
    Team: [{ id: 'team-sam', owner_id: 'sam' }],
    TeamMember: [{ id: 'm1', team_id: 'team-sam', user_id: 'sam', role: 'owner' }],
    SimpleBanners: [{ id: 'banner', userId: 'sam' }],
    developer_api_keys: [{ id: 'k1', user_id: 'sam', revoked_at: null }, { id: 'k2', user_id: 'someone-else', revoked_at: null }],
    consumer_api_keys: [{ id: 'k3', user_id: 'sam', revoked_at: null }],
  }
})

describe('people who only use a password', () => {
  it('sign in and stay signed in', async () => {
    const session = await passwordSession()
    expect(session.id).toBe('sam')
    expect(await stillSignedIn(session)).toBe(true)
  })

  it('sign in once more if their session is from before this change', async () => {
    const { passwordMark, ...older } = await passwordSession()
    expect(await stillSignedIn(older)).toBe(false)
  })

  it('stay signed in when the database cannot answer', async () => {
    const session = await passwordSession()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    h.failOn = 'User'
    expect(await stillSignedIn(session)).toBe(true)
  })

  it('are signed out everywhere when the password changes', async () => {
    const session = await passwordSession()
    account().password = bcrypt.hashSync('Second-pass-2', 4)
    expect(await stillSignedIn(session)).toBe(false)
  })
})

describe('people who only use Google', () => {
  it('get a new account whose email counts as proven', async () => {
    h.tables.User = []
    const session = await withGoogle()
    expect(account()).toMatchObject({ email: EMAIL, emailVerified: expect.any(String) })
    expect(await stillSignedIn(session)).toBe(true)
  })

  it('keep their account and API keys', async () => {
    account().password = null
    const session = await withGoogle()
    expect(await stillSignedIn(session)).toBe(true)
    expect(account()).toMatchObject({ id: 'sam', password: null, emailVerified: expect.any(String) })
    expect(activeKeys()).toBe(3)
  })

  it('need an email address Google has checked', async () => {
    expect(await withGoogle({ email_verified: false })).toBeNull()
    expect(await withGoogle({})).toBeNull()
    expect(account()).toMatchObject({ password: HASH, emailVerified: null })
  })
})

describe('people who use both', () => {
  it('first Google sign-in with an unproven email: the earlier password, sessions and API keys stop working', async () => {
    const earlier = await passwordSession()
    const google = await withGoogle()

    expect(await stillSignedIn(google)).toBe(true)
    expect(await stillSignedIn(earlier)).toBe(false)
    expect(await withPassword()).toBeNull()
    expect(h.tables.developer_api_keys[0].revoked_at).toBeTruthy()
    expect(h.tables.consumer_api_keys[0].revoked_at).toBeTruthy()
    expect(h.tables.developer_api_keys[1].revoked_at).toBeNull()
  })

  it('keep the account, plan, workspace and banners when that happens', async () => {
    const google = await withGoogle()
    expect(google).toMatchObject({ id: 'sam', currentTeamId: 'team-sam', userRole: 'owner', planTier: 'pro_annual' })
    expect(h.tables.SimpleBanners).toEqual([{ id: 'banner', userId: 'sam' }])
  })

  it('keep a password that was set after the email was proven', async () => {
    account().emailVerified = '2026-12-30T00:00:00.000Z'
    const earlier = await passwordSession()
    const google = await withGoogle()

    expect(account().password).toBe(HASH)
    expect(activeKeys()).toBe(3)
    expect(await stillSignedIn(earlier)).toBe(true)
    expect(await stillSignedIn(google)).toBe(true)
    expect(await withPassword()).toMatchObject({ id: 'sam' })
  })

  it('are not let in half done: if a step fails, the next Google sign-in finishes it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const earlier = await passwordSession()
    h.failOn = 'developer_api_keys'
    expect(await withGoogle()).toBeNull()
    expect(await stillSignedIn(earlier)).toBe(false)
    expect(account().emailVerified).toBeNull()

    h.failOn = null
    expect(await withGoogle()).toMatchObject({ id: 'sam' })
    expect(account()).toMatchObject({ password: null, emailVerified: expect.any(String) })
    expect(activeKeys()).toBe(1)
  })
})

describe('two things at the same moment', () => {
  it('a key being made during the first Google sign-in is switched off too', async () => {
    h.meanwhile = () => h.tables.developer_api_keys.push({ id: 'late', user_id: 'sam', revoked_at: null })
    expect(await withGoogle()).toMatchObject({ id: 'sam' })
    expect(activeKeys()).toBe(1)
  })

  it('a password reset during the first Google sign-in keeps the new password', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const fresh = bcrypt.hashSync('Second-pass-2', 4)
    h.meanwhile = () => Object.assign(account(), { password: fresh, emailVerified: '2026-12-30T00:00:00.000Z' })
    expect(await withGoogle()).toBeNull()
    expect(account().password).toBe(fresh)
    expect(await withGoogle()).toMatchObject({ id: 'sam' })
    expect(await withPassword('Second-pass-2')).toMatchObject({ id: 'sam' })
  })
})

describe('people invited to a team', () => {
  beforeEach(() => {
    h.tables.Team.push({ id: 'team-boss', owner_id: 'boss' })
    h.tables.TeamMember.push({ id: 'm2', team_id: 'team-boss', user_id: 'sam', role: 'editor' })
    account().currentTeamId = 'team-boss'
  })

  it('keep their place and role on their first Google sign-in', async () => {
    const session = await withGoogle()
    expect(session).toMatchObject({ id: 'sam', currentTeamId: 'team-boss', userRole: 'editor' })
    expect(h.tables.TeamMember).toHaveLength(2)
  })

  it('keep them after a password change, once they sign in again', async () => {
    account().password = bcrypt.hashSync('Second-pass-2', 4)
    expect(await withPassword('Second-pass-2')).toMatchObject({ currentTeamId: 'team-boss', userRole: 'editor' })
  })
})

describe('limit on password tries', () => {
  const tries = async (count: number, address: (n: number) => string) => {
    for (let n = 0; n < count; n++) await withPassword('Wrong-pass-9', address(n)).catch(() => {})
  }
  const strangers = (n: number) => `198.51.100.${n}`

  it('stops one address after 10 tries on an account, even with the right password', async () => {
    await tries(10, () => '203.0.113.5')
    await expect(withPassword(PASSWORD, '203.0.113.5')).rejects.toThrow('TooManyAttempts')
    expect(await withPassword(PASSWORD, '203.0.113.6')).toMatchObject({ id: 'sam' })
  })

  it('stops many addresses trying one account', async () => {
    await tries(100, strangers)
    await expect(withPassword(PASSWORD, '203.0.113.6')).rejects.toThrow('TooManyAttempts')
  })

  it('still lets the customer in from a browser they have used before', async () => {
    await withPassword()
    const customer = h.browser
    h.browser = new Map()
    await tries(120, strangers)
    h.browser = customer
    expect(await withPassword()).toMatchObject({ id: 'sam' })
  })

  it('never holds up Google', async () => {
    await tries(120, strangers)
    expect(await withGoogle()).toMatchObject({ id: 'sam' })
  })

  it('counts an email without an account the same way', async () => {
    h.tables.User = []
    await tries(10, () => '203.0.113.5')
    await expect(withPassword(PASSWORD, '203.0.113.5')).rejects.toThrow('TooManyAttempts')
  })
})
