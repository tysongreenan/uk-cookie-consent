import { beforeEach, describe, expect, it, vi } from 'vitest'

const jar = new Map<string, string>()

// The browser library's own ids are UUID v7; anything else is ignored.
const ANON = '01941f29-7c00-7aaa-8bbb-0123456789ab'
const OTHER_ANON = '01941f29-7c00-7ccc-9ddd-ba9876543210'

// Next hands out the cookies as a promise. Reading them without waiting finds nothing,
// and the signup would lose its link to the visitor's earlier activity.
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
  }),
}))

import { POSTHOG_DISTINCT_COOKIE, POSTHOG_SESSION_COOKIE } from '@/lib/posthog-identity'
import { identityForUser } from '@/lib/posthog-server'

describe('identityForUser', () => {
  beforeEach(() => jar.clear())

  it('links a signup to the anonymous visitor in the cookie (Google sign-in has no headers)', async () => {
    jar.set(POSTHOG_DISTINCT_COOKIE, ANON)
    jar.set(POSTHOG_SESSION_COOKIE, 'session-9')

    expect(await identityForUser('user-1')).toEqual({
      distinctId: 'user-1',
      anonDistinctId: ANON,
      sessionId: 'session-9',
    })
  })

  it('prefers the headers over the cookie', async () => {
    jar.set(POSTHOG_DISTINCT_COOKIE, OTHER_ANON)
    const headers = new Headers({ 'x-posthog-distinct-id': ANON })

    expect((await identityForUser('user-1', { headers })).anonDistinctId).toBe(ANON)
  })

  it('still answers when there is no cookie', async () => {
    const identity = await identityForUser('user-1')

    expect(identity.distinctId).toBe('user-1')
    expect(identity.anonDistinctId).toBeUndefined()
  })
})
