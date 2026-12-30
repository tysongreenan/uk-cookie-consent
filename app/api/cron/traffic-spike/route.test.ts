import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// In-memory stand-ins for the database and email. Nothing real is sent.
type Row = Record<string, any>
let tables: Record<string, Row[]>
let broken: string | null
let emailWorks: boolean
const sent: { to: string; subject: string; text: string }[] = []

vi.mock('@/lib/email', () => ({ sendEmail: async (o: { to: string; subject: string; text: string }) => { if (emailWorks) sent.push(o); return emailWorks } }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    rpc: (_fn: string, args: { p_dimension: string }) => ({
      abortSignal: async () => ({ data: args.p_dimension === 'country' ? [{ value: 'US', impressions: 75 }, { value: 'PT', impressions: 25 }] : [], error: null }),
    }),
    from: (table: string) => {
      const filters: ((r: Row) => boolean)[] = []
      const result = () => broken === table
        ? { data: null, error: { message: 'database is down' } }
        : { data: (tables[table] || []).filter((r) => filters.every((f) => f(r))), error: null }
      const q: any = {
        select: () => q,
        order: () => q,
        limit: () => q,
        abortSignal: () => q,
        eq: (c: string, v: unknown) => { filters.push((r) => r[c] === v); return q },
        gte: (c: string, v: any) => { filters.push((r) => r[c] >= v); return q },
        in: (c: string, v: unknown[]) => { filters.push((r) => v.includes(r[c])); return q },
        maybeSingle: async () => ({ data: result().data?.[0] ?? null, error: null }),
        then: (ok: (v: unknown) => unknown) => ok(result()),
        insert: (row: Row) => { tables[table].unshift({ ...row, created_at: new Date().toISOString() }); return { abortSignal: async () => ({ error: null }) } },
        delete: () => ({ eq: (_c: string, token: string) => { tables[table] = tables[table].filter((r) => r.metadata.token !== token); return { abortSignal: async () => ({ error: null }) } } }),
      }
      return q
    },
  }),
}))

const TODAY = '2030-03-20'
const date = (offset: number) => new Date(Date.parse(`${TODAY}T00:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10)
const stat = (offset: number, impressions: number, accepts: number) => ({ user_id: 'u1', banner_id: 'b1', date: date(offset), impressions, accepts, rejects: 0 })
const history = () => Array.from({ length: 14 }, (_, i) => stat(-14 + i, 100_000, 40_000))

const run = async (at = `${TODAY}T12:00:00Z`, key = 's') => {
  vi.setSystemTime(new Date(at))
  const { GET } = await import('./route')
  const { NextRequest } = await import('next/server')
  return GET(new NextRequest('https://x/api/cron/traffic-spike', { headers: { authorization: `Bearer ${key}` } }))
}

describe('traffic spike cron', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    broken = null; emailWorks = true; sent.length = 0
    tables = {
      banner_stats: [...history(), stat(0, 500_000, 20_000)],
      audit_log: [],
      SimpleBanners: [{ id: 'b1', userId: 'u1', name: 'Example <Shop>', config: { branding: { privacyPolicy: { url: 'https://shop.example.com/privacy' } } } }],
      User: [{ id: 'u1', email: 'owner@example.com' }],
    }
    Object.assign(process.env, { CRON_SECRET: 's', ADMIN_EMAILS: 'admin@example.com', NEXT_PUBLIC_SUPABASE_URL: 'https://s', SUPABASE_SERVICE_ROLE_KEY: 'k' })
  })
  afterEach(() => vi.useRealTimers())

  it('rejects a call without the key', async () => {
    expect((await run(undefined, 'wrong')).status).toBe(401)
    expect(sent).toEqual([])
  })

  it('emails the admin once per incident, never the customer, then sends an all-clear', async () => {
    expect((await run()).status).toBe(200)
    await run(`${TODAY}T13:00:00Z`)
    expect(sent.map((e) => e.to)).toEqual(['admin@example.com'])
    expect(sent[0].subject).toContain('look like a bot')
    for (const part of ['Example <Shop>', 'shop.example.com', '500,000', '50,000', 'US 75%, PT 25%', `began on ${TODAY}`]) expect(sent[0].text).toContain(part)

    // Next day: yesterday is still over the line, so the incident stays open.
    await run(`${date(1)}T12:00:00Z`)
    expect(sent).toHaveLength(1)
    await run(`${date(2)}T12:00:00Z`)
    await run(`${date(2)}T13:00:00Z`)
    expect(sent).toHaveLength(2)
    expect(sent[1].subject).toContain('back to normal')
  })

  it('stays quiet on a normal day and on a real busy day', async () => {
    tables.banner_stats = [...history(), stat(0, 60_000, 24_000)]
    await run()
    tables.banner_stats = [...history(), stat(0, 300_000, 110_000)]
    await run()
    expect(sent).toEqual([])
  })

  it('does not send an all-clear the same day when the level dips just under the line', async () => {
    tables.banner_stats = [...history(), stat(0, 200_000, 10_000)]
    await run()
    await run(`${TODAY}T20:00:00Z`) // same total, now 2.4x of the time passed
    expect(sent).toHaveLength(1)
  })

  it('counts only the rows of the account that owns the banner', async () => {
    tables.banner_stats.push({ ...stat(0, 60_000, 0), user_id: 'u2' })
    await run()
    expect(sent).toHaveLength(1)
    expect(sent[0].text).toContain('500,000')
    expect(sent[0].text).toContain('owner@example.com')
  })

  it('tries again next hour when the email did not go out', async () => {
    emailWorks = false
    expect((await run()).status).toBe(500)
    emailWorks = true
    await run(`${TODAY}T13:00:00Z`)
    expect(sent).toHaveLength(1)
  })

  it('tries the all-clear again when its email did not go out', async () => {
    await run()
    emailWorks = false
    expect((await run(`${date(2)}T12:00:00Z`)).status).toBe(500)
    emailWorks = true
    await run(`${date(2)}T13:00:00Z`)
    expect(sent.map((e) => e.subject)).toEqual([expect.stringContaining('look like a bot'), expect.stringContaining('back to normal')])
  })

  it.each(['banner_stats', 'audit_log', 'SimpleBanners'])('sends nothing when %s cannot be read', async (table) => {
    broken = table
    expect((await run()).status).toBe(500)
    expect(sent).toEqual([])
  })
})
