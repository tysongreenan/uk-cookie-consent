import { beforeEach, describe, expect, it, vi } from 'vitest'

const U = '11111111-1111-4111-8111-111111111111'
const OWNER = '22222222-2222-4222-8222-222222222222'
let users: Record<string, any> = {}
let teams: Record<string, any> = {}
let banners: Record<string, any> = {}
let rpcs: { fn: string; args: any }[] = []
let tableCalls: string[] = []

vi.mock('@/lib/rate-limit', () => ({ RateLimit: class { check = async () => ({ allowed: true }) } }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      tableCalls.push(table)
      let id: string
      const q: any = {
        select: () => q,
        eq: (_c: string, v: string) => { id = v; return q },
        maybeSingle: async () => ({ data: banners[id] ?? null, error: null }),
        single: async () => {
          const row = (table === 'User' ? users : teams)[id]
          return row ? { data: row, error: null } : { data: null, error: { message: 'none' } }
        },
      }
      return q
    },
    rpc: (fn: string, args: any) => {
      rpcs.push({ fn, args })
      return Promise.resolve({ error: null })
    },
  }),
}))

const post = async (event: Record<string, unknown>, headers: Record<string, string> = {}) => {
  const { POST } = await import('./route')
  const { NextRequest } = await import('next/server')
  const res = await POST(new NextRequest('https://x/api/v1/track', {
    method: 'POST',
    headers,
    body: JSON.stringify({ userId: U, events: [{ type: 'impression', ...event }] }),
  }))
  return res.json()
}
const visitorCountry = () => rpcs.find((r) => r.fn === 'record_banner_visitor')?.args.p_country

describe('/api/v1/track', () => {
  beforeEach(() => {
    users = { [U]: { planTier: 'pro', currentTeamId: null } }
    teams = {}
    banners = {}
    rpcs = []
    tableCalls = []
  })

  it('stores events for a free team member on the owner\'s paid plan', async () => {
    users = { [U]: { planTier: 'free', currentTeamId: 't1' }, [OWNER]: { planTier: 'pro' } }
    teams = { t1: { owner_id: OWNER } }
    expect(await post({})).toEqual({ success: true })
    expect(rpcs.some((r) => r.fn === 'record_banner_stat')).toBe(true)
  })

  it('still rejects a free user with no paid team, and stores nothing', async () => {
    users = { [U]: { planTier: 'free', currentTeamId: null } }
    expect(await post({})).toEqual({ success: false, reason: 'plan_required' })
    expect(rpcs).toEqual([])
  })

  it('counts a banner view for a free user, and stores no analytics', async () => {
    users = { [U]: { planTier: 'free', currentTeamId: null } }
    const B = '33333333-3333-4333-8333-333333333333'
    banners = { [U]: { id: B } }
    const { POST } = await import('./route')
    const { NextRequest } = await import('next/server')
    const send = async (weight: unknown) => (await POST(new NextRequest('https://x/api/v1/track', {
      method: 'POST',
      body: JSON.stringify({ userId: U, bannerId: B, events: [{ type: 'view', weight }] }),
    }))).json()

    expect(await send(1)).toEqual({ success: true })
    expect(await send(20)).toEqual({ success: true })
    expect(await send(999999)).toEqual({ success: true })
    expect(rpcs.map((r) => r.fn)).toEqual(['increment_free_view', 'increment_free_view', 'increment_free_view'])
    expect(rpcs.map((r) => r.args.p_weight)).toEqual([1, 20, 1])
    expect(rpcs[0].args).toMatchObject({ p_user_id: U, p_banner_id: B })
    expect(rpcs[0].args.p_month).toMatch(/^\d{4}-\d{2}-01$/)
  })

  it('does not count a view for a banner the account does not own', async () => {
    users = { [U]: { planTier: 'free', currentTeamId: null } }
    const { POST } = await import('./route')
    const { NextRequest } = await import('next/server')
    const res = await POST(new NextRequest('https://x/api/v1/track', {
      method: 'POST',
      body: JSON.stringify({ userId: U, bannerId: '33333333-3333-4333-8333-333333333333', events: [{ type: 'view', weight: 20 }] }),
    }))
    expect(await res.json()).toEqual({ success: false, reason: 'unknown_banner' })
    expect(rpcs).toEqual([])
  })

  it('lets one request carry at most 3 weighted events', async () => {
    const { POST } = await import('./route')
    const { NextRequest } = await import('next/server')
    await POST(new NextRequest('https://x/api/v1/track', {
      method: 'POST',
      body: JSON.stringify({ userId: U, events: Array.from({ length: 10 }, () => ({ type: 'impression', weight: 20 })) }),
    }))
    const weights = rpcs.filter((r) => r.fn === 'record_banner_stat').map((r) => r.args.p_weight)
    expect(weights).toEqual([20, 20, 20, 1, 1, 1, 1, 1, 1, 1])
  })

  it('does not count a view for a paid user', async () => {
    expect(await post({ type: 'view' })).toEqual({ success: true })
    expect(rpcs).toEqual([])
  })

  it('counts a sampled event 20 times and stores the page by section', async () => {
    await post({ weight: 20, pagePath: '/products/shoes/123' })
    const stat = rpcs.find((r) => r.fn === 'record_banner_stat')!.args
    const visitor = rpcs.find((r) => r.fn === 'record_banner_visitor')!.args
    expect(stat.p_weight).toBe(20)
    expect(visitor).toMatchObject({ p_weight: 20, p_page_path: '/products/*' })
  })

  it('counts an ordinary event once, keeps the exact page, and ignores a made-up weight', async () => {
    await post({ weight: 5000, pagePath: '/products/shoes/123' })
    expect(rpcs.find((r) => r.fn === 'record_banner_stat')!.args.p_weight).toBe(1)
    expect(rpcs.find((r) => r.fn === 'record_banner_visitor')!.args).toMatchObject({ p_weight: 1, p_page_path: '/products/shoes/123' })
  })

  it('does one query for a directly paying user', async () => {
    await post({})
    expect(tableCalls).toEqual(['User'])
  })

  it('prefers the request country header over the client value', async () => {
    await post({ country: 'GB' }, { 'x-vercel-ip-country': 'CA' })
    expect(visitorCountry()).toBe('CA')
  })

  it('falls back to the client country, then unknown', async () => {
    await post({ country: 'GB' }, { 'x-vercel-ip-country': 'bad' })
    expect(visitorCountry()).toBe('GB')
    rpcs = []
    await post({})
    expect(visitorCountry()).toBe('unknown')
  })
})
