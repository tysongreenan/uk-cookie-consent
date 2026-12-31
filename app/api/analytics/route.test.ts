import { beforeEach, describe, expect, it, vi } from 'vitest'

let users: Record<string, any> = {}
let teams: Record<string, any> = {}
let statRows: any[] = []
let statCalls: { method: string; args: any[] }[] = []
const NOW = '2026-12-06T12:00:00Z'

vi.mock('next-auth', () => ({ getServerSession: async () => ({ user: { id: 'u1' } }) }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      let id: string
      const q: any = {}
      for (const m of ['select', 'eq', 'gte', 'order', 'limit']) {
        q[m] = (...args: any[]) => {
          if (table === 'banner_stats') statCalls.push({ method: m, args })
          if (m === 'eq' && args[0] === 'id') id = args[1]
          return q
        }
      }
      q.single = async () => {
        const row = (table === 'User' ? users : teams)[id]
        return row ? { data: row, error: null } : { data: null, error: { message: 'none' } }
      }
      q.maybeSingle = async () => ({ data: table === 'TeamMember' ? { role: 'editor' } : teams[id] ?? null, error: null })
      q.then = (ok: any) => {
        if (table !== 'banner_stats') return ok({ data: [], error: null })
        // Behave like PostgREST: filter, order, cap.
        const gte = statCalls.find((c) => c.method === 'gte')?.args[1]
        const order = statCalls.find((c) => c.method === 'order')?.args[1]
        const limit = statCalls.find((c) => c.method === 'limit')?.args[0] ?? 1000
        let rows = statRows.filter((r) => !gte || r.date >= gte)
        rows = [...rows].sort((a, b) => (order?.ascending === false ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)))
        return ok({ data: rows.slice(0, limit), error: null })
      }
      return q
    },
  }),
}))

const get = async () => {
  const { GET } = await import('./route')
  const { NextRequest } = await import('next/server')
  return (await GET(new NextRequest('https://x/api/analytics'))).json()
}

describe('/api/analytics', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(NOW))
    users = { u1: { planTier: 'pro', currentTeamId: null } }
    teams = {}
    statRows = []
    statCalls = []
  })

  it('enables analytics for a free member of a paid team', async () => {
    users = { u1: { planTier: 'free', currentTeamId: 't1' }, o1: { planTier: 'pro' } }
    teams = { t1: { owner_id: 'o1' } }
    expect((await get()).analyticsEnabled).toBe(true)
  })

  it('still shows the upgrade state for a free user without a paid team', async () => {
    users = { u1: { planTier: 'free', currentTeamId: null } }
    expect((await get()).analyticsEnabled).toBe(false)
  })

  it('returns the latest 30 days, not the oldest rows, ascending by date', async () => {
    // 3 banners x 60 days = 180 rows (more than the old 90-row cap)
    for (let d = 59; d >= 0; d--) {
      const date = new Date(Date.parse(NOW) - d * 86400000).toISOString().split('T')[0]
      for (const b of ['a', 'b', 'c']) statRows.push({ date, banner_id: b, impressions: 1 })
    }
    const { stats } = await get()
    const dates = stats.map((s: any) => s.date)
    expect(dates[dates.length - 1]).toBe('2026-12-06')
    expect(dates[0] >= '2026-11-06').toBe(true)
    expect(dates).toEqual([...dates].sort())
  })

  it('keeps the newest rows if the row cap is hit', async () => {
    for (let i = 0; i < 1200; i++) statRows.push({ date: '2026-12-0' + (1 + (i % 6)), banner_id: String(i), impressions: 1 })
    const { stats } = await get()
    expect(stats.length).toBe(1000)
    expect(stats[stats.length - 1].date).toBe('2026-12-06')
  })
})
