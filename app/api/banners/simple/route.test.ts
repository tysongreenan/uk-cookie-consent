import { afterEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

// Saving a banner, against a fake database.
let list: { data: object[] | null; error: object | null }
let planTier = 'pro'

vi.mock('next-auth', () => ({ getServerSession: async () => ({ user: { id: 'user-1', planTier } }) }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    rpc: async (name: string) => (name === 'get_banners_simple' ? list : { data: null, error: null }),
  }),
}))
vi.mock('@/lib/audit-log', () => ({ logActivity: vi.fn(), AuditAction: {} }))
vi.mock('@/lib/posthog-server', () => ({
  capturePlanned: vi.fn(),
  captureServerException: vi.fn(),
  identityForUser: () => ({ distinctId: 'user-1' }),
}))

const save = async () => {
  const { POST } = await import('./route')
  const body = JSON.stringify({ name: 'Mine', config: { name: 'Mine' } })
  return (await POST(new NextRequest('https://x/api/banners/simple', { method: 'POST', body }))).json()
}

describe('POST /api/banners/simple', () => {
  afterEach(() => { planTier = 'pro' })

  it("says whether this was the account's first banner", async () => {
    list = { data: [], error: null }
    expect(await save()).toMatchObject({ success: true, isFirstBanner: true })

    list = { data: [{ id: 'older' }], error: null }
    expect(await save()).toMatchObject({ success: true, isFirstBanner: false })
  })

  it("doesn't guess when the account's list could not be read", async () => {
    list = { data: null, error: { message: 'timeout' } }
    const saved = await save()
    expect(saved.success).toBe(true)
    expect(saved).not.toHaveProperty('isFirstBanner')
  })
  it.each([['free', 'Free'], ['starter', 'Starter']])('names the plan someone is on when its banner limit is reached: %s', async (tier, name) => {
    planTier = tier
    list = { data: [{ id: 'older' }], error: null }
    expect(await save()).toMatchObject({ upgradeRequired: true, error: expect.stringContaining(`1 banner limit on the ${name} plan`) })
  })
})
