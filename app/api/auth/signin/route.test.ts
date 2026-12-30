import { beforeEach, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { fakeSupabase } from '@/lib/test-support/fake-supabase'

const h = vi.hoisted(() => ({ allowed: true, tables: {} as Record<string, any[]> }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ from: (table: string) => fakeSupabase(h.tables).from(table) }),
}))
vi.mock('@/lib/sign-in-limit', () => ({ signInAllowed: async () => h.allowed }))

import { POST } from './route'

const signIn = () =>
  POST(new NextRequest('https://x/api/auth/signin', {
    method: 'POST',
    body: JSON.stringify({ email: 'sam@example.test', password: 'Some-pass-1' }),
  }))

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://db.invalid')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key')
  vi.spyOn(console, 'log').mockImplementation(() => {})
  h.allowed = true
  h.tables = { User: [{ id: 'sam', email: 'sam@example.test', password: null }] }
})

it('follows the shared sign-in limit', async () => {
  h.allowed = false
  expect((await signIn()).status).toBe(429)
})

it('answers an account without a password like a wrong password', async () => {
  expect((await signIn()).status).toBe(401)
})
