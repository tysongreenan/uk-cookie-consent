import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FULL_COUNT_UNTIL } from '@/lib/free-views'
import { fakeSupabase } from '@/lib/test-support/fake-supabase'

const world = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, session: null as any }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => fakeSupabase(world.tables) }))
vi.mock('next-auth', () => ({ getServerSession: async () => world.session }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
import { GET } from './route'
import { GET as statistics } from '../../analytics/route'
import { GET as dimensions } from '../../analytics/dimensions/route'
import { GET as exportStatistics } from '../../analytics/export/route'
import { GET as benchmarks } from '../../analytics/benchmarks/route'

const day = (date: string, accepts: number, rejects: number, more = {}) => ({ user_id: 'u1', banner_id: 'b1', date, impressions: accepts + rejects, accepts, rejects, dismisses: 7, country: 'CA', ...more })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-15T12:00:00Z') })
  vi.stubEnv('NEW_PRICING_FROM', '2026-01-01')
  world.session = { user: { id: 'u1' } }
  world.tables = {
    User: [{ id: 'u1', planTier: 'starter', currentTeamId: null }], Team: [], TeamMember: [], SimpleBanners: [],
    banner_stats: [day('2027-03-02', 10, 4), day('2027-03-14', 5, 1), day('2027-01-31', 3, 2), day('2026-09-30', 99, 99), day('2027-03-03', 50, 50, { user_id: 'u2' })],
  }
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs() })

describe('accept and decline totals', () => {
  it('adds up each month, newest first, for this account only', async () => {
    expect(await (await GET()).json()).toEqual({
      months: [{ month: '2027-03-01', accepted: 15, declined: 5 }, { month: '2027-02-01', accepted: 0, declined: 0 }, { month: '2027-01-01', accepted: 3, declined: 2 }],
      about: false,
    })
  })
  it('says when the numbers are not exact', async () => {
    world.tables.banner_stats.push(day('2027-03-04', FULL_COUNT_UNTIL, 0))
    expect((await (await GET()).json()).about).toBe(true)
  })
  it('gives an empty account one month of zeros', async () => {
    world.tables.banner_stats = []
    expect((await (await GET()).json()).months).toEqual([{ month: '2027-03-01', accepted: 0, declined: 0 }])
  })
  it('is refused on Free, signed out, and while the new pricing is off', async () => {
    world.tables.User[0].planTier = 'free'
    expect((await GET()).status).toBe(403)
    world.session = null
    expect((await GET()).status).toBe(401)
    vi.stubEnv('NEW_PRICING_FROM', '')
    expect((await GET()).status).toBe(404)
  })
  it('is for the owner and admins of a workspace', async () => {
    world.tables.User = [{ id: 'u1', planTier: 'free', currentTeamId: 't' }, { id: 'boss', planTier: 'starter', currentTeamId: 't' }]
    world.tables.Team = [{ id: 't', owner_id: 'boss' }]
    world.tables.TeamMember = [{ team_id: 't', user_id: 'u1', role: 'editor' }]
    expect((await GET()).status).toBe(403)
    world.tables.TeamMember[0].role = 'admin'
    expect((await GET()).status).toBe(200)
  })
  it('does not open the full statistics for Starter', async () => {
    const request = new Request('http://x/api/analytics?dimension=country') as any
    expect(await (await statistics(request)).json()).toEqual({ stats: [], banners: [], analyticsEnabled: false })
    for (const route of [dimensions, exportStatistics, benchmarks]) expect((await route(request)).status).toBe(403)
  })
})
