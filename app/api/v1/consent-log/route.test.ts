import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { MemoryRateLimit } from '@/lib/memory-rate-limit'
import { SWITCHED_OFF_GRACE_MS } from '@/lib/visitor-endpoint'

const USER = '11111111-1111-4111-8111-111111111111'
const OWNER = '55555555-5555-4555-8555-555555555555'
const BANNER = '22222222-2222-4222-8222-222222222222'
let saved: any[] = []
let rpcs: string[] = []
/** Rows by table and id. A row can be { fail: true }: the database doesn't answer. */
let rows: Record<string, Record<string, any>> = {}
let insertErrors: any[] = []
let inserts: any[] = []
let reads: string[] = []

const cache = vi.hoisted(() => new Map<string, any>())
const ttls = vi.hoisted(() => [] as unknown[])
vi.mock('@vercel/functions', () => ({
  waitUntil: () => {},
  getCache: () => ({ get: async (key: string) => { if (cacheBroken) throw new Error('cache'); return cache.get(key) ?? null }, set: async (key: string, value: any, options: any) => { ttls.push(options?.ttl); if (cacheBroken) throw new Error('cache'); cache.set(key, value) } }),
}))
let cacheBroken = false

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      let id = ''
      const q: any = {
        select: () => q,
        eq: (column: string, value: string) => { expect(column).toBe('id'); id = value; return q },
        single: async () => {
          reads.push(table)
          const row = rows[table]?.[id]
          if (row?.fail) return { data: null, error: { code: '08006', message: 'connection failure' } }
          return row ? { data: row, error: null } : { data: null, error: { code: 'PGRST116', message: 'no rows' } }
        },
        insert: async (row: any) => {
          inserts.push(row)
          const error = insertErrors.shift() ?? null
          if (!error) saved.push(row)
          return { error }
        },
      }
      return q
    },
    rpc: async (fn: string) => { rpcs.push(fn); return { data: null, error: null } },
  }),
}))

import { POST } from './route'

const real = {
  userId: USER, bannerId: BANNER, consentId: '33333333-3333-4333-8333-333333333333',
  hashedCookieId: 'a'.repeat(64), decision: 'accept',
  categories: { analytics: true, marketing: true, functionality: false }, pagePath: '/shop',
}
let address = 0
const send = (body: string, headers: Record<string, string> = {}) => POST(new NextRequest('https://x/api/v1/consent-log', {
  method: 'POST', headers: { 'x-forwarded-for': `10.0.0.${address}`, ...headers }, body,
}))
const post = (body: object = {}, headers?: Record<string, string>) => send(JSON.stringify({ ...real, ...body }), headers)
const answer = async (body: object = {}) => (await post(body)).json()

describe('/api/v1/consent-log', () => {
  beforeEach(() => {
    address++
    saved = []
    inserts = []
    reads = []
    cache.clear()
    cacheBroken = false
    rpcs = []
    insertErrors = []
    rows = {
      User: { [USER]: { planTier: 'pro_annual', featureFreezeDate: null, currentTeamId: null } },
      SimpleBanners: { [BANNER]: { userId: USER, isActive: true, updatedAt: '2026-01-01T00:00:00Z' } },
    }
    vi.restoreAllMocks()
    for (const level of ['log', 'warn', 'error'] as const) vi.spyOn(console, level).mockImplementation(() => {})
  })

  // banner.js no longer sends a country. Without the header every new record would lose it.
  it('takes the country from the request, not from the script', async () => {
    await post({}, { 'x-vercel-ip-country': 'CA' })
    await post({ country: 'US' }, { 'x-vercel-ip-country': 'CA' })
    expect(saved.map((r) => r.country)).toEqual(['CA', 'CA'])
  })

  it('falls back to the script, then to unknown, and always saves the record', async () => {
    await post({ country: 'GB' }, { 'x-vercel-ip-country': 'bad' })
    await post({ country: 'gb' })
    await post({})
    expect(saved.map((r) => r.country)).toEqual(['GB', 'unknown', 'unknown'])
  })

  it('leaves room for many shoppers behind one address, without asking the database', async () => {
    const from = async (ip: string) => (await post({}, { 'x-forwarded-for': ip })).status
    for (let i = 0; i < 120; i++) expect(await from('1.1.1.1')).toBe(200)
    expect(await from('1.1.1.1')).toBe(429)
    expect(await from('2.2.2.2')).toBe(200)
    expect(saved).toHaveLength(121)
    expect(rpcs).toEqual([])
  })

  describe('keeps the record when something on our side breaks', () => {
    it.each(['User', 'SimpleBanners'])('the %s lookup', async (table) => {
      rows[table] = { [table === 'User' ? USER : BANNER]: { fail: true } }
      expect(await answer()).toEqual({ success: true })
      expect(saved).toHaveLength(1)
    })

    it('the workspace lookups', async () => {
      rows.User[USER] = { planTier: 'free', currentTeamId: 't1' }
      rows.Team = { t1: { fail: true } }
      expect(await answer()).toEqual({ success: true })
      rows.Team = { t1: { owner_id: OWNER } }
      rows.User[OWNER] = { fail: true }
      expect(await answer()).toEqual({ success: true })
      expect(saved.map((r) => r.team_id)).toEqual(['t1', 't1'])
    })

    it('but a clear no from one lookup still counts when the other fails', async () => {
      rows.User[USER] = { fail: true }
      rows.SimpleBanners[BANNER].userId = OWNER
      expect(await answer()).toEqual({ success: false, reason: 'unknown_banner' })
      rows.SimpleBanners[BANNER] = { userId: USER, isActive: false, updatedAt: '2026-01-01T00:00:00Z' }
      expect(await answer()).toEqual({ success: false, reason: 'inactive_banner' })
      rows.SimpleBanners[BANNER] = { fail: true }
      delete rows.User[USER]
      expect(await answer()).toEqual({ success: false, reason: 'unknown_user' })
      expect(saved).toEqual([])
    })

    it('the rate limit check', async () => {
      vi.spyOn(MemoryRateLimit.prototype, 'check').mockRejectedValue(new Error('broken'))
      expect(await answer()).toEqual({ success: true })
    })

    it('saving: tries once more with the same id, so it can never be saved twice', async () => {
      insertErrors = [{ code: '57014', message: 'timeout' }]
      expect(await answer()).toEqual({ success: true })
      expect(inserts).toHaveLength(2)
      expect(inserts[1].id).toBe(inserts[0].id)
      insertErrors = [{ code: '57014', message: 'timeout' }, { code: '23505', message: 'duplicate key' }]
      expect(await answer()).toEqual({ success: true })
      insertErrors = [{ message: 'down' }, { message: 'down' }]
      expect((await post()).status).toBe(500)
    })

    it('the cache', async () => {
      cacheBroken = true
      expect(await answer()).toEqual({ success: true })
      expect(await answer()).toEqual({ success: true })
      expect(saved).toHaveLength(2)
    })
  })

  describe('checks the banner', () => {
    it('must exist and belong to the account', async () => {
      expect(await answer({ bannerId: '99999999-9999-4999-8999-999999999999' })).toEqual({ success: false, reason: 'unknown_banner' })
      rows.SimpleBanners[BANNER].userId = OWNER
      expect(await answer()).toEqual({ success: false, reason: 'unknown_banner' })
      expect(await answer({ userId: '99999999-9999-4999-8999-999999999999' })).toEqual({ success: false, reason: 'unknown_user' })
      expect(saved).toEqual([])
    })

    it('must be on, or switched off less than two days ago: browsers still have the script', async () => {
      rows.SimpleBanners[BANNER] = { userId: USER, isActive: false, updatedAt: new Date(Date.now() - SWITCHED_OFF_GRACE_MS + 60_000).toISOString() }
      expect(await answer()).toEqual({ success: true })
      cache.clear()
      rows.SimpleBanners[BANNER].updatedAt = new Date(Date.now() - SWITCHED_OFF_GRACE_MS - 60_000).toISOString()
      expect(await answer()).toEqual({ success: false, reason: 'inactive_banner' })
      expect(saved).toHaveLength(1)
    })

    it('counts the plan of the account or of its workspace owner', async () => {
      rows.User[USER] = { planTier: 'free', currentTeamId: 't1' }
      expect(await answer()).toEqual({ success: false, reason: 'plan_required' })
      rows.Team = { t1: { owner_id: OWNER } }
      rows.User[OWNER] = { planTier: 'pro_annual' }
      expect(await answer()).toEqual({ success: true })
      expect(saved[0].team_id).toBe('t1')
    })
  })

  describe('remembers a yes for a few minutes', () => {
    it('so the next records need no lookups', async () => {
      for (let i = 0; i < 5; i++) await post()
      expect(reads.sort()).toEqual(['SimpleBanners', 'User'])
      expect(saved).toHaveLength(5)
      expect(new Set(ttls)).toEqual(new Set([300]))
    })

    it('but never refuses on an old answer: a plan bought a minute ago counts', async () => {
      cache.set(`visitor-access:v1:${USER}:${BANNER}`, { status: 'ok', teamId: null, plans: [{ tier: 'free', featureFreezeDate: null }] })
      expect(await answer()).toEqual({ success: true })
    })

    it('and asks again when the remembered answer makes no sense', async () => {
      for (const odd of [{ status: 'ok' }, 'x', 5, { status: 'ok', plans: 'x' }]) {
        cache.set(`visitor-access:v1:${USER}:${BANNER}`, odd)
        expect(await answer()).toEqual({ success: true })
      }
    })

    it('and remembers no refusal, so made-up ids fill nothing', async () => {
      await post({ bannerId: '99999999-9999-4999-8999-999999999999' })
      rows.User[USER].planTier = 'free'
      await post()
      rows.User = { [USER]: { fail: true } }
      await post()
      expect(cache.size).toBe(0)
    })
  })

  describe('limits what a request may contain', () => {
    it('keeps only the three categories', async () => {
      await post({ categories: { ...real.categories, extra: 'x'.repeat(500), __proto__: { a: 1 } } })
      expect(saved[0].categories).toEqual(real.categories)
    })

    it.each([
      ['no categories', { categories: undefined }],
      ['a list', { categories: [true, true, true] }],
      ['a missing category', { categories: { analytics: true, marketing: true } }],
      ['a category that is not true or false', { categories: { ...real.categories, analytics: 'yes' } }],
      ['a made-up decision', { decision: 'maybe' }],
      ['a list as decision', { decision: ['accept'] }],
      ['a bad cookie hash', { hashedCookieId: 'zz' }],
      ['a bad consent id', { consentId: 'nope' }],
      ['a body over 4 KB', { padding: 'x'.repeat(4096) }],
    ])('refuses %s', async (_name, body) => {
      expect((await post(body)).status).toBe(400)
      expect(inserts).toEqual([])
    })

    it('refuses a body that is not an object', async () => {
      for (const body of ['', 'null', '[]', '"x"', '{']) expect((await send(body)).status).toBe(400)
    })

    it('stores only a path as the page', async () => {
      for (const pagePath of ['/a?email=x@y.z#b', '=cmd()', 'https://x.example/a', 5, undefined, '/\u0000<b>']) await post({ pagePath })
      expect(saved.map((r) => r.page_path)).toEqual(['/a', '/', '/', '/', '/', '/b'])
    })
  })
})
