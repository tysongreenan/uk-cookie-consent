import bcrypt from 'bcryptjs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { fakeSupabase } from '@/lib/test-support/fake-supabase'

// Asking for a reset link and using it, against a fake database. The email is caught, never sent.
const h = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, emails: [] as { html: string }[] }))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ from: (table: string) => fakeSupabase(h.tables).from(table) }),
}))
vi.mock('@/lib/email', () => ({ sendEmail: async (email: { html: string }) => void h.emails.push(email) }))
vi.mock('@/lib/rate-limit', () => {
  const open = { check: async () => ({ allowed: true }) }
  return { passwordResetRateLimit: open, passwordResetSubmitRateLimit: open, RateLimit: class {} }
})

import { POST as askForLink } from '../forgot-password/route'
import { POST as resetPassword } from './route'

const EMAIL = 'sam@example.test'
const OLD_LINK = 'a'.repeat(64)
const post = (body: object) => new NextRequest('https://x/api', { method: 'POST', body: JSON.stringify(body) })
const useLink = (token: string) => resetPassword(post({ token, email: EMAIL, password: 'New-pass-1' }))
const account = () => h.tables.User[0]
const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString()

async function emailedCode() {
  await askForLink(post({ email: EMAIL }))
  return h.emails[0].html.match(/token=([0-9a-f]+)/)![1]
}

beforeEach(() => {
  vi.stubEnv('NEXTAUTH_SECRET', 'test-secret')
  h.emails = []
  h.tables = {
    User: [{ id: 'sam', email: EMAIL, password: 'old-hash', emailVerified: null, resetToken: null, resetTokenExpiresAt: null }],
    developer_api_keys: [{ id: 'k1', user_id: 'sam', revoked_at: null }],
    consumer_api_keys: [{ id: 'k2', user_id: 'sam', revoked_at: null }],
  }
})

describe('password reset links', () => {
  it('come with our name and address, and no unsubscribe', async () => {
    vi.stubEnv('BUSINESS_ADDRESS', '1 Example Street, Sampletown')
    await emailedCode()
    const [mail] = h.emails as { html: string; headers?: object }[]
    expect(mail.html).toContain('Cookie Banner, 1 Example Street, Sampletown<br>www.cookie-banner.ca')
    expect(mail.html).not.toContain('unsubscribe')
    expect(mail.headers).toBeUndefined()
  })

  it('are not readable in the database, and work once', async () => {
    const code = await emailedCode()
    expect(account().resetToken).not.toContain(code)

    expect((await useLink(code)).status).toBe(200)
    expect(await bcrypt.compare('New-pass-1', account().password)).toBe(true)
    expect((await useLink(code)).status).toBe(400)
  })

  it('do not accept what the database holds', async () => {
    await emailedCode()
    expect((await useLink(account().resetToken)).status).toBe(400)
    expect(account().password).toBe('old-hash')
  })

  it('still work if they were emailed before this change', async () => {
    Object.assign(account(), { resetToken: OLD_LINK, resetTokenExpiresAt: inMinutes(30) })
    expect((await useLink('b'.repeat(64))).status).toBe(400)
    expect((await useLink(OLD_LINK)).status).toBe(200)
  })

  it('say so when they have run out', async () => {
    Object.assign(account(), { resetToken: OLD_LINK, resetTokenExpiresAt: inMinutes(-1) })
    const res = await useLink(OLD_LINK)
    expect(res.status).toBe(400)
    expect((await res.json()).error).toContain('expired')
    expect(account().password).toBe('old-hash')
  })
})

describe('what a reset proves', () => {
  const keysOff = () => !!h.tables.developer_api_keys[0].revoked_at && !!h.tables.consumer_api_keys[0].revoked_at

  it('first proof of the email: marks it proven and switches off earlier API keys', async () => {
    await useLink(await emailedCode())
    expect(account().emailVerified).toEqual(expect.any(String))
    expect(keysOff()).toBe(true)
  })

  it.each([
    ['the email was already proven', { emailVerified: '2026-12-30T00:00:00.000Z' }],
    ['the person only used Google until now', { password: null }],
  ])('keeps API keys when %s', async (_, over) => {
    Object.assign(account(), over)
    await useLink(await emailedCode())
    expect(account().emailVerified).toEqual(expect.any(String))
    expect(keysOff()).toBe(false)
  })

  it('makes this browser a known one, so sign-in limits do not hold it up', async () => {
    const res = await useLink(await emailedCode())
    expect(res.headers.get('set-cookie')).toMatch(/cb-known-browser-.*HttpOnly/i)
  })
})
