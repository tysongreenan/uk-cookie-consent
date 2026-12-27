import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const USER = '11111111-1111-4111-8111-111111111111'
const BANNER = '22222222-2222-4222-8222-222222222222'
let saved: any[] = []
let rpcs: string[] = []

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      const q: any = {
        select: () => q,
        eq: () => q,
        single: async () => ({
          data: table === 'User' ? { planTier: 'pro_annual', featureFreezeDate: null, currentTeamId: null } : { id: BANNER, userId: USER },
          error: null,
        }),
        insert: async (row: any) => { saved.push(row); return { error: null } },
      }
      return q
    },
    rpc: async (fn: string) => { rpcs.push(fn); return { data: null, error: null } },
  }),
}))

import { POST } from './route'

const post = (body: object, headers: Record<string, string> = {}) => POST(new NextRequest('https://x/api/v1/consent-log', {
  method: 'POST',
  headers,
  body: JSON.stringify({
    userId: USER, bannerId: BANNER, consentId: '33333333-3333-4333-8333-333333333333',
    hashedCookieId: 'a'.repeat(64), decision: 'accept', categories: { analytics: true }, ...body,
  }),
}))

describe('/api/v1/consent-log', () => {
  beforeEach(() => { saved = []; rpcs = [] })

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

  it('limits each visitor to 60 a minute without asking the database', async () => {
    const send = async (ip: string) => (await post({}, { 'x-forwarded-for': ip })).status
    for (let i = 0; i < 60; i++) expect(await send('1.1.1.1')).toBe(200)
    expect(await send('1.1.1.1')).toBe(429)
    expect(await send('2.2.2.2')).toBe(200)
    expect(saved).toHaveLength(61)
    expect(rpcs).toEqual([])
  })
})
