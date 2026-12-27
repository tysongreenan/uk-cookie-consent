import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

// The one account in the made-up database. A null password means the person only uses Google.
let person: { id: string; email: string; password: string | null }
let writes: { table: string; kind: string }[] = []

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      const write = (kind: string) => () => { writes.push({ table, kind }); return q }
      const q: any = {
        select: () => q,
        eq: () => q,
        single: async () => ({ data: table === 'User' ? person : null, error: null }),
        insert: write('insert'),
        update: write('update'),
        upsert: write('upsert'),
        delete: write('delete'),
        then: (done: any) => done({ data: null, error: null }),
      }
      return q
    },
  }),
}))
vi.mock('@/lib/rate-limit', () => ({ registrationRateLimit: { check: async () => ({ allowed: true, resetTime: 0 }) } }))
vi.mock('@/lib/email', () => ({ sendWelcomeEmail: vi.fn() }))
vi.mock('@/lib/audit-log', () => ({ logActivity: vi.fn(), AuditAction: {} }))
vi.mock('@/lib/posthog-server', () => ({ capturePlanned: vi.fn(), captureServerException: vi.fn(), identityForUser: vi.fn() }))

import { POST } from './route'

const signUp = () => POST(new NextRequest('https://x/api/auth/register', {
  method: 'POST',
  body: JSON.stringify({ email: 'sam@example.test', name: 'Sam', password: 'New-pass-1!x' }),
}))

describe('/api/auth/register with an email that already has an account', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:1')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'local')
    writes = []
  })

  it.each([['only uses Google', null], ['has a password', 'a-hash']])('changes nothing when the person %s', async (_, password) => {
    person = { id: '1', email: 'sam@example.test', password }
    const res = await signUp()
    expect(res.status).toBe(400)
    expect(writes).toEqual([])
  })
})
