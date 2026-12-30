import { describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('next-auth', () => ({ getServerSession: async () => null }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('@/lib/rate-limit', () => ({ RateLimit: class { async check() { return { allowed: true } } } }))
vi.mock('@/lib/posthog-server', () => ({
  capturePlanned: async () => {},
  captureServerException: async () => {},
  getPostHogDistinctId: () => 'anonymous',
  getPostHogSessionId: () => undefined,
  identityForUser: async () => null,
}))

const inputs = {
  businessName: 'Example', businessType: 'website', websiteUrl: 'https://example.com',
  contactEmail: 'hello@example.com', country: 'CA', thirdPartyServices: ['Google Analytics'],
  cookies: [{ name: '_ga', category: 'analytics' }], jurisdictions: ['pipeda'],
}

const routes = {
  privacy: () => import('@/app/api/privacy-policy/generate/route'),
  cookie: () => import('@/app/api/cookie-policy/generate/route'),
}

describe.each(Object.entries(routes))('%s policy generator input limits', (_name, load) => {
  const post = async (body: unknown) => {
    const { POST } = await load()
    return POST(new NextRequest('http://localhost/generate', { method: 'POST', body: JSON.stringify(body) }))
  }

  it('accepts a normal form', async () => {
    expect((await post(inputs)).status).toBe(200)
  })

  it('refuses a list that is too long, in plain words', async () => {
    const res = await post({ ...inputs, thirdPartyServices: Array(201).fill('x') })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toContain('up to 200 entries')
  })

  it('refuses a request that is too big', async () => {
    const res = await post({ ...inputs, extra: 'x'.repeat(1_000_001) })
    expect(res.status).toBe(413)
    expect((await res.json()).error).toContain('too much information')
  })
})
