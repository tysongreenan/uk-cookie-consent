import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
let rpcErrors: Record<string, { code?: string; message: string }> = {}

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
      return Promise.resolve({ error: rpcErrors[fn] ?? null })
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
/** The banner events of every request, in the order they were sent to the database. */
const savedEvents = () => rpcs.filter((r) => r.fn === 'record_banner_events').flatMap((r) => r.args.p_events)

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
    rpcErrors = {}
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('stores events for a free team member on the owner\'s paid plan', async () => {
    users = { [U]: { planTier: 'free', currentTeamId: 't1' }, [OWNER]: { planTier: 'pro' } }
    teams = { t1: { owner_id: OWNER } }
    expect(await post({})).toEqual({ success: true })
    expect(savedEvents()).toHaveLength(1)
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
    expect(rpcs).toHaveLength(1)
    expect(savedEvents()).toMatchObject([{ type: 'accept', page_path: '/' }])
  })

  it('saves at most 5 banner events, of which at most 3 events are weighted', async () => {
    statRows = [{ impressions: PAID_WEIGHT_ACCEPT_FROM_VIEWS_30D }]
    const { POST } = await import('./route')
    const { NextRequest } = await import('next/server')
    await POST(new NextRequest('https://x/api/v1/track', {
      method: 'POST',
      body: JSON.stringify({ userId: U, bannerId: PB, events: Array.from({ length: 10 }, () => ({ type: 'impression', weight: 20 })) }),
    }))
    expect(savedEvents().map((e) => e.weight)).toEqual([20, 20, 20, 1, 1])
    expect(rpcs).toHaveLength(1)
  })

  it('does not count a view for a paid user', async () => {
    expect(await post({ type: 'view' })).toEqual({ success: true })
    expect(rpcs).toEqual([])
  })

  it('counts a sampled event 20 times and stores the page by section, for a busy banner', async () => {
    statRows = [{ impressions: 100_000 }, { impressions: PAID_WEIGHT_ACCEPT_FROM_VIEWS_30D - 100_000 }]
    await post({ weight: 20, pagePath: '/products/shoes/123' }, {}, PB)
    expect(savedEvents()).toMatchObject([{ weight: 20, page_path: '/products/*' }])
  })

  it('counts weight 20 as 1 with the exact page on a quiet banner', async () => {
    statRows = [{ impressions: PAID_WEIGHT_ACCEPT_FROM_VIEWS_30D - 1 }]
    await post({ weight: 20, pagePath: '/products/shoes/123' }, {}, PB)
    expect(savedEvents()).toMatchObject([{ weight: 1, page_path: '/products/shoes/123' }])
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
    expect(savedEvents().map((e) => e.weight)).toEqual([20, 20, 20, 20, 20])
  })

  it('counts an ordinary event once, keeps the exact page, and ignores a made-up weight', async () => {
    await post({ weight: 5000, pagePath: '/products/shoes/123' })
    expect(savedEvents()).toMatchObject([{ weight: 1, page_path: '/products/shoes/123' }])
  })

  it('asks only for the account and the banner for a directly paying user', async () => {
    await post({})
    expect(tableCalls).toEqual(['User', 'SimpleBanners'])
  })

  it('prefers the request country header over the client value', async () => {
    await post({ country: 'GB' }, { 'x-vercel-ip-country': 'CA' })
    expect(savedEvents()[0].country).toBe('CA')
  })

  it('falls back to the client country, then unknown', async () => {
    await post({ country: 'GB' }, { 'x-vercel-ip-country': 'bad' })
    expect(savedEvents()[0].country).toBe('GB')
    rpcs = []
    await post({})
    expect(savedEvents()[0].country).toBe('unknown')
  })

  const day = () => new Date().toISOString().slice(0, 10)
  const choice = { type: 'custom', decisionTime: 1234.4, gpc: true, isReturning: true, source: 'Google', device: 'mobile', country: 'CA', pagePath: '/a' }

  it('sends everything about an event in one call', async () => {
    await post(choice)
    expect(rpcs).toEqual([{ fn: 'record_banner_events', args: { p_user_id: U, p_banner_id: PB, p_date: day(), p_events: [
      { type: 'accept', source: 'google', device: 'mobile', country: 'CA', page_path: '/a', decision_time_ms: 1234, is_returning: true, gpc: true, weight: 1 },
    ] } }])
  })

  it('counts menu events and banner events against one limit, and only calls for what there is', async () => {
    const { POST } = await import('./route')
    const { NextRequest } = await import('next/server')
    const send = (events: string[]) => POST(new NextRequest('https://x/api/v1/track', {
      method: 'POST', body: JSON.stringify({ userId: U, bannerId: PB, events: events.map((type) => ({ type })) }),
    }))
    await send(['a11y_toggle', 'impression', 'accept', 'impression', 'accept', 'impression'])
    expect(savedEvents()).toHaveLength(4)
    expect(rpcs.map((r) => r.fn).sort()).toEqual(['increment_a11y_stat', 'record_banner_events'])
    rpcs = []
    await send(['a11y_toggle'])
    expect(rpcs.map((r) => r.fn)).toEqual(['increment_a11y_stat'])
  })

  // PGRST202: no such function. The rest are errors the database rolled back.
  it.each(['PGRST202', '42883', '42501', '40P01', '23503', 'P0001', 'XX000'])('uses the two older calls after %s, where nothing was saved', async (code) => {
    rpcErrors.record_banner_events = { code, message: 'x' }
    expect(await post(choice)).toEqual({ success: true })
    const shared = { p_user_id: U, p_banner_id: PB, p_date: day(), p_event_type: 'accept', p_decision_time_ms: 1234, p_gpc: true, p_weight: 1 }
    expect(rpcs.slice(1)).toEqual([
      { fn: 'record_banner_stat', args: { ...shared, p_is_returning: true } },
      { fn: 'record_banner_visitor', args: { ...shared, p_source: 'google', p_device: 'mobile', p_country: 'CA', p_page_path: '/a' } },
    ])
  })

  it('saves every event of the request that way, and menu events only once', async () => {
    rpcErrors.record_banner_events = { code: 'PGRST202', message: 'x' }
    const { POST } = await import('./route')
    const { NextRequest } = await import('next/server')
    await POST(new NextRequest('https://x/api/v1/track', {
      method: 'POST', body: JSON.stringify({ userId: U, bannerId: PB, events: [{ type: 'impression' }, { type: 'a11y_toggle' }, { type: 'reject' }] }),
    }))
    const types = (fn: string) => rpcs.filter((r) => r.fn === fn).map((r) => r.args.p_event_type)
    expect(types('record_banner_stat')).toEqual(['impression', 'reject'])
    expect(types('record_banner_visitor')).toEqual(['impression', 'reject'])
    expect(types('increment_a11y_stat')).toEqual(['a11y_toggle'])
  })

  // No answer, a lost connection, a gateway page: it may have been saved. 5x: the database is full, busy or stopping.
  it.each([undefined, '', 'ECONNRESET', 'EPIPE', 'PGRST000', 'PGRST001', 'PGRST003', '08006', '40003', '53300', '55P03', '57014', '57P01'])('never saves twice after %s', async (code) => {
    rpcErrors.record_banner_events = { code, message: 'x' }
    expect(await post(choice)).toEqual({ success: true })
    expect(rpcs.map((r) => r.fn)).toEqual(['record_banner_events'])
  })

  describe('Free and Starter with the new pricing', () => {
    const count = async (events: object[], userAgent = 'Mozilla/5.0') => {
      const { POST } = await import('./route')
      const { NextRequest } = await import('next/server')
      await POST(new NextRequest('https://x/api/v1/track', {
        method: 'POST', headers: { 'user-agent': userAgent }, body: JSON.stringify({ userId: U, bannerId: PB, events }),
      }))
      return rpcs.map((r) => [r.fn, r.args.p_event_type, r.args.p_weight])
    }
    beforeEach(() => {
      vi.stubEnv('NEW_PRICING_FROM', '2026-01-01')
      users = { [U]: { planTier: 'free', currentTeamId: null } }
    })
    afterEach(() => vi.unstubAllEnvs())

    it.each(['free', 'starter'])('counts a %s view and choice in the daily totals', async (planTier) => {
      users[U].planTier = planTier
      expect(await count([{ type: 'view' }])).toEqual([['record_banner_stat', 'impression', 1]])
      rpcs = []
      expect(await count([{ type: 'reject' }])).toEqual([['record_banner_stat', 'reject', 1]])
    })

    it('counts one view and one choice per request, whatever it claims', async () => {
      const flood = [...Array(5)].flatMap(() => [{ type: 'view', weight: 20 }, { type: 'accept' }])
      expect(await count(flood)).toEqual([['record_banner_stat', 'impression', 1], ['record_banner_stat', 'accept', 1]])
    })

    it('does not count browsers that say they are automated', async () => {
      expect(await count([{ type: 'view' }], 'Mozilla/5.0 (compatible; Googlebot/2.1)')).toEqual([])
      expect(await count([{ type: 'view' }], 'HeadlessChrome/120')).toEqual([])
    })

    it('counts as before when the switch is off', async () => {
      vi.stubEnv('NEW_PRICING_FROM', '')
      expect(await count([{ type: 'view' }], 'Googlebot')).toEqual([['increment_free_view', undefined, 1]])
      rpcs = []
      expect(await count([{ type: 'accept' }])).toEqual([])
    })
  })
})
