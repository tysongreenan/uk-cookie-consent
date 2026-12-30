import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FULL_COUNT_UNTIL, PAID_WEIGHT_ACCEPT_FROM_VIEWS_30D } from '@/lib/free-views'

const U = '11111111-1111-4111-8111-111111111111'
const PB = '44444444-4444-4444-8444-444444444444'
const OWNER = '22222222-2222-4222-8222-222222222222'
let users: Record<string, any> = {}
let teams: Record<string, any> = {}
let banners: Record<string, any> = {}
let rpcs: { fn: string; args: any }[] = []
let tableCalls: string[] = []
let statRows: { impressions: number }[] = []
let freeCount: { views: number } | null = null

const cache = vi.hoisted(() => new Map<string, any>())
const ttls = vi.hoisted(() => [] as unknown[])
vi.mock('@vercel/functions', () => ({
  waitUntil: () => {},
  getCache: () => ({ get: async (key: string) => cache.get(key) ?? null, set: async (key: string, value: any, options: any) => { ttls.push(options?.ttl); cache.set(key, value) } }),
}))
vi.mock('@/lib/memory-rate-limit', () => ({ MemoryRateLimit: class { check = async () => ({ allowed: true }) } }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      tableCalls.push(table)
      let id: string
      const q: any = {
        select: () => q,
        eq: (_c: string, v: string) => { id = v; return q },
        gte: async () => ({ data: statRows, error: null }),
        maybeSingle: async () => ({ data: freeCount, error: null }),
        single: async () => {
          const row = ({ User: users, Team: teams, SimpleBanners: banners } as Record<string, Record<string, any>>)[table][id]
          if (row?.fail) return { data: null, error: { code: '08006', message: 'connection failure' } }
          return row ? { data: row, error: null } : { data: null, error: { code: 'PGRST116', message: 'none' } }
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

const post = async (event: Record<string, unknown>, headers: Record<string, string> = {}, bannerId: string | undefined = PB) => {
  const { POST } = await import('./route')
  const { NextRequest } = await import('next/server')
  const res = await POST(new NextRequest('https://x/api/v1/track', {
    method: 'POST',
    headers,
    body: JSON.stringify({ userId: U, bannerId, events: [{ type: 'impression', ...event }] }),
  }))
  return res.json()
}
const visitorCountry = () => rpcs.find((r) => r.fn === 'record_banner_visitor')?.args.p_country

describe('/api/v1/track', () => {
  beforeEach(() => {
    cache.clear()
    users = { [U]: { planTier: 'pro', currentTeamId: null } }
    teams = {}
    banners = { [PB]: { userId: U, isActive: true } }
    rpcs = []
    tableCalls = []
    statRows = []
    freeCount = null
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
    banners = { [B]: { userId: U, isActive: true } }
    const { POST } = await import('./route')
    const { NextRequest } = await import('next/server')
    const send = async (weight: unknown) => (await POST(new NextRequest('https://x/api/v1/track', {
      method: 'POST',
      body: JSON.stringify({ userId: U, bannerId: B, events: [{ type: 'view', weight }] }),
    }))).json()

    expect(await send(1)).toEqual({ success: true })
    expect(await send(20)).toEqual({ success: true })
    freeCount = { views: FULL_COUNT_UNTIL / 2 }
    expect(await send(20)).toEqual({ success: true })
    expect(await send(999999)).toEqual({ success: true })
    expect(rpcs.map((r) => r.fn)).toEqual(Array(4).fill('increment_free_view'))
    // weight 20 is only honoured once the banner is past half the month threshold
    expect(rpcs.map((r) => r.args.p_weight)).toEqual([1, 1, 20, 1])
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

  it('stores no statistics for a banner that is unknown, switched off or someone else\'s', async () => {
    expect(await post({}, {}, '33333333-3333-4333-8333-333333333333')).toEqual({ success: false, reason: 'unknown_banner' })
    cache.clear()
    banners[PB].userId = OWNER
    expect(await post({})).toEqual({ success: false, reason: 'unknown_banner' })
    banners[PB] = { userId: U, isActive: false, updatedAt: '2026-01-01T00:00:00Z' }
    expect(await post({})).toEqual({ success: false, reason: 'inactive_banner' })
    expect(rpcs).toEqual([])
  })

  it('says so when the database does not answer, instead of calling the account free', async () => {
    users[U] = { fail: true }
    expect(await post({})).toEqual({ success: false })
    expect(rpcs).toEqual([])
  })

  it('refuses odd bodies and skips odd events', async () => {
    const { POST } = await import('./route')
    const { NextRequest } = await import('next/server')
    const send = async (body: unknown) => (await POST(new NextRequest('https://x/api/v1/track', { method: 'POST', body: JSON.stringify(body) }))).status
    const events = [{ type: 'impression' }]
    for (const body of [null, [], { userId: U, events }, { userId: [U], bannerId: PB, events }, { userId: U, bannerId: PB, events: [] }, { userId: U, bannerId: PB, events, padding: 'x'.repeat(16384) }]) {
      expect(await send(body)).toBe(400)
    }
    expect(await send({ userId: U, bannerId: PB, events: [null, 'x', { type: ['accept'] }, { type: 'made_up' }, { type: 'accept', pagePath: '=1+1' }] })).toBe(200)
    expect(rpcs.map((r) => r.fn)).toEqual(['record_banner_stat', 'record_banner_visitor'])
    expect(rpcs[1].args.p_page_path).toBe('/')
  })

  it('makes at most 10 database writes, of which at most 3 events are weighted', async () => {
    statRows = [{ impressions: PAID_WEIGHT_ACCEPT_FROM_VIEWS_30D }]
    const { POST } = await import('./route')
    const { NextRequest } = await import('next/server')
    await POST(new NextRequest('https://x/api/v1/track', {
      method: 'POST',
      body: JSON.stringify({ userId: U, bannerId: PB, events: Array.from({ length: 10 }, () => ({ type: 'impression', weight: 20 })) }),
    }))
    const weights = rpcs.filter((r) => r.fn === 'record_banner_stat').map((r) => r.args.p_weight)
    expect(weights).toEqual([20, 20, 20, 1, 1])
    expect(rpcs).toHaveLength(10)
  })

  it('does not count a view for a paid user', async () => {
    expect(await post({ type: 'view' })).toEqual({ success: true })
    expect(rpcs).toEqual([])
  })

  it('counts a sampled event 20 times and stores the page by section, for a busy banner', async () => {
    statRows = [{ impressions: 100_000 }, { impressions: PAID_WEIGHT_ACCEPT_FROM_VIEWS_30D - 100_000 }]
    await post({ weight: 20, pagePath: '/products/shoes/123' }, {}, PB)
    const stat = rpcs.find((r) => r.fn === 'record_banner_stat')!.args
    const visitor = rpcs.find((r) => r.fn === 'record_banner_visitor')!.args
    expect(stat.p_weight).toBe(20)
    expect(visitor).toMatchObject({ p_weight: 20, p_page_path: '/products/*' })
  })

  it('counts weight 20 as 1 with the exact page on a quiet banner', async () => {
    statRows = [{ impressions: PAID_WEIGHT_ACCEPT_FROM_VIEWS_30D - 1 }]
    await post({ weight: 20, pagePath: '/products/shoes/123' }, {}, PB)
    const stats = rpcs.filter((r) => r.fn === 'record_banner_stat').map((r) => r.args.p_weight)
    const pages = rpcs.filter((r) => r.fn === 'record_banner_visitor').map((r) => r.args.p_page_path)
    expect(stats).toEqual([1])
    expect(pages).toEqual(['/products/shoes/123'])
  })

  it('makes no banner_stats query when no event claims weight 20', async () => {
    await post({ weight: 5000 }, {}, PB)
    await post({}, {}, PB)
    expect(tableCalls).not.toContain('banner_stats')
  })

  it('asks the database once, then only writes, for a busy banner', async () => {
    statRows = [{ impressions: PAID_WEIGHT_ACCEPT_FROM_VIEWS_30D }]
    for (let i = 0; i < 5; i++) await post({ weight: 20 })
    expect(tableCalls.sort()).toEqual(['SimpleBanners', 'User', 'banner_stats'])
    expect(ttls).toContain(300)
    expect(new Set(ttls).size).toBe(1)
    expect(rpcs.filter((r) => r.fn === 'record_banner_stat').map((r) => r.args.p_weight)).toEqual([20, 20, 20, 20, 20])
  })

  it('counts an ordinary event once, keeps the exact page, and ignores a made-up weight', async () => {
    await post({ weight: 5000, pagePath: '/products/shoes/123' })
    expect(rpcs.find((r) => r.fn === 'record_banner_stat')!.args.p_weight).toBe(1)
    expect(rpcs.find((r) => r.fn === 'record_banner_visitor')!.args).toMatchObject({ p_weight: 1, p_page_path: '/products/shoes/123' })
  })

  it('asks only for the account and the banner for a directly paying user', async () => {
    await post({})
    expect(tableCalls).toEqual(['User', 'SimpleBanners'])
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
