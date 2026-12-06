import { beforeEach, describe, expect, it, vi } from 'vitest'

const U = '11111111-1111-4111-8111-111111111111'
const OWNER = '22222222-2222-4222-8222-222222222222'
let users: Record<string, any> = {}
let teams: Record<string, any> = {}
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
const visitorCountry = () => rpcs.find((r) => r.fn === 'increment_banner_visitor')?.args.p_country

describe('/api/v1/track', () => {
  beforeEach(() => {
    users = { [U]: { planTier: 'pro', currentTeamId: null } }
    teams = {}
    rpcs = []
    tableCalls = []
  })

  it('stores events for a free team member on the owner\'s paid plan', async () => {
    users = { [U]: { planTier: 'free', currentTeamId: 't1' }, [OWNER]: { planTier: 'pro' } }
    teams = { t1: { owner_id: OWNER } }
    expect(await post({})).toEqual({ success: true })
    expect(rpcs.some((r) => r.fn === 'increment_banner_stat')).toBe(true)
  })

  it('still rejects a free user with no paid team, and stores nothing', async () => {
    users = { [U]: { planTier: 'free', currentTeamId: null } }
    expect(await post({})).toEqual({ success: false, reason: 'plan_required' })
    expect(rpcs).toEqual([])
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
