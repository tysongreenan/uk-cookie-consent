import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TRAP_FIELD } from '@/lib/support-message'

// The real sender and limiter, with the email package and the database pretended.
const { send, rpc } = vi.hoisted(() => ({ send: vi.fn(), rpc: vi.fn() }))
vi.mock('resend', () => ({ Resend: class { emails = { send } } }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ rpc }) }))

const good = { email: 'ann@example.com', website: 'example.com', message: 'Hello <b>there</b>\nSecond line' }
const post = async (body: unknown, headers: Record<string, string> = {}) => {
  const { POST } = await import('./route')
  return POST(new NextRequest('https://x/api/support', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.9', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body),
  }))
}
const logs: unknown[][] = []

beforeEach(() => {
  vi.stubEnv('NEW_PRICING_FROM', '2020-01-01')
  vi.stubEnv('RESEND_API_KEY', 're_test')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://db.test')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test')
  send.mockReset().mockResolvedValue({ error: null })
  rpc.mockReset().mockResolvedValue({ data: [{ allowed: true, remaining: 4, reset_at: new Date().toISOString() }], error: null })
  logs.length = 0
  for (const kind of ['log', 'error', 'warn', 'info'] as const) vi.spyOn(console, kind).mockImplementation((...a) => { logs.push(a) })
})
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('POST /api/support', () => {
  it('mails support once, with the visitor as reply-to, and nobody else', async () => {
    const response = await post(good)
    expect([response.status, await response.json()]).toEqual([200, { sent: true }])
    expect(send).toHaveBeenCalledTimes(1)
    const mail = send.mock.calls[0][0]
    expect(mail).toMatchObject({ to: 'support@cookie-banner.ca', replyTo: 'ann@example.com', subject: 'Question from ann@example.com' })
    expect(mail.cc ?? mail.bcc).toBeUndefined()
    expect(mail.html).toContain('Hello &lt;b&gt;there&lt;/b&gt;\nSecond line')
    expect(mail.html).not.toContain('<b>')
    expect(mail.text).toContain('Website: example.com')
    expect(JSON.stringify(logs)).not.toMatch(/ann@example|Hello|example\.com/)
  })

  it.each([
    ['no email', { ...good, email: '' }, 'email'],
    ['not an email', { ...good, email: 'ann' }, 'email'],
    ['a second address', { ...good, email: 'ann@example.com,bob@example.com' }, 'email'],
    ['a line break in the email', { ...good, email: 'ann@example.com\nBcc: bob@example.com' }, 'email'],
    ['a name with brackets', { ...good, email: 'Ann<ann@example.com>' }, 'email'],
    ['an email that is not text', { ...good, email: ['ann@example.com'] }, 'email'],
    ['no message', { ...good, message: ' \n ' }, 'message'],
    ['a message that is too long', { ...good, message: 'a'.repeat(4001) }, 'message'],
    ['a website that is too long', { ...good, website: 'a'.repeat(201) }, 'website'],
  ])('sends nothing and names the field: %s', async (_, body, field) => {
    const response = await post(body)
    expect(response.status).toBe(400)
    expect(Object.keys((await response.json()).errors)).toEqual([field])
    expect(send).not.toHaveBeenCalled()
    expect(rpc).not.toHaveBeenCalled()
  })

  it.each(['', 'nonsense', 'null', '[]', '"text"'])('survives a body that is not a form: %s', async (body) => {
    expect((await post(body)).status).toBe(400)
    expect(send).not.toHaveBeenCalled()
  })

  it('takes nothing another website can send without asking', async () => {
    expect((await post(good, { 'content-type': 'text/plain' })).status).toBe(415)
    expect(send).not.toHaveBeenCalled()
  })

  it('sends nothing, and does not say it did, when the hidden field is filled in', async () => {
    const response = await post({ ...good, [TRAP_FIELD]: 'x' })
    expect(response.ok).toBe(false)
    expect(await response.json()).not.toHaveProperty('sent')
    expect(send).not.toHaveBeenCalled()
  })

  it('counts per visitor under its own name, and stops at the limit', async () => {
    rpc.mockResolvedValue({ data: [{ allowed: false, remaining: 0, reset_at: new Date().toISOString() }], error: null })
    expect((await post(good)).status).toBe(429)
    expect(rpc.mock.calls[0][1]).toMatchObject({ p_key: 'support-form:3600000:5:203.0.113.9', p_max_requests: 5 })
    expect(send).not.toHaveBeenCalled()
  })

  it('stops for everyone at the daily total', async () => {
    rpc.mockImplementation(async (_, a) => ({ data: [{ allowed: !a.p_key.startsWith('support-form-all:'), remaining: 0, reset_at: new Date().toISOString() }], error: null }))
    expect((await post(good)).status).toBe(429)
    expect(rpc.mock.calls.map(([, a]) => a.p_key)).toEqual(['support-form:3600000:5:203.0.113.9', 'support-form-all:86400000:100:all'])
    expect(send).not.toHaveBeenCalled()
  })

  it('sends nothing when it cannot count', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'down' } })
    expect((await post(good)).status).toBe(429)
    expect(send).not.toHaveBeenCalled()
  })

  it.each([
    ['the sender refuses', () => send.mockResolvedValue({ error: { message: 'no' } })],
    ['the sender is down', () => send.mockRejectedValue(new Error('down'))],
    ['there is no key', () => vi.stubEnv('RESEND_API_KEY', '')],
  ])('never says sent when %s', async (_, breakIt) => {
    breakIt()
    const response = await post(good)
    expect(response.status).toBe(502)
    expect(await response.json()).not.toHaveProperty('sent')
    // Nothing they typed ends up in our logs.
    expect(JSON.stringify(logs)).not.toMatch(/ann@example|Hello|example\.com/)
  })

  it('does not answer while the new pricing is off', async () => {
    vi.stubEnv('NEW_PRICING_FROM', '')
    expect((await post(good)).status).toBe(404)
    expect(send).not.toHaveBeenCalled()
  })
})
