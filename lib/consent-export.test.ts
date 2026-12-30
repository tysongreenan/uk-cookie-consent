import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextStart } from './consent-cut'
import { consentCsv, exportAccess } from './consent-export'
import { fakeSupabase } from './test-support/fake-supabase'

const world = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, session: null as any, allowed: true }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => fakeSupabase(world.tables) }))
vi.mock('next-auth', () => ({ getServerSession: async () => world.session }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('@/lib/audit-log', () => ({ logActivity: vi.fn(), AuditAction: {} }))
vi.mock('@/lib/rate-limit', () => ({ RateLimit: class { check = async () => ({ allowed: world.allowed }) } }))
import { GET } from '../app/api/consent-logs/download/route'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const [boss, admin, editor, stranger, team, banner, otherBanner] = [1, 2, 3, 4, 50, 60, 61].map(id)
const db = () => fakeSupabase(world.tables) as any
const END = '2027-12-31T23:59:59.999999Z'
let made = 0
const record = (user_id: string, recorded_at: string, more = {}) => {
  const row = { id: id(1000 + ++made), consent_id: `c${made}`, banner_id: banner, user_id, team_id: null, recorded_at, decision: 'accept', categories: { analytics: true, marketing: false }, country: 'CA', page_path: '/', hashed_cookie_id: 'SECRET', ...more }
  world.tables.consent_records.push(row)
  return row
}
const stamp = (n: number) => `${new Date(Date.UTC(2027, 0, 1) + n * 1000).toISOString().slice(0, 23)}+00:00`
async function csv(scope: { userId: string; teamId: string | null }, filters = {}, limits?: { records: number; ms: number }) {
  let text = ''
  for await (const piece of consentCsv(db(), scope, { from: null, to: END, bannerId: null, ...filters }, limits)) text += piece
  return text.replace('\uFEFF', '').trimEnd().split('\r\n')
}
const ids = (lines: string[]) => lines.slice(1).map((line) => line.split(',')[0])

beforeEach(() => {
  made = 0
  vi.stubEnv('NEW_PRICING_FROM', '2026-01-01')
  // The workspace roles are looked up with a client that needs these to exist.
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://fake')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'fake')
  world.allowed = true
  world.session = { user: { id: boss } }
  world.tables = {
    User: [
      { id: boss, planTier: 'business', currentTeamId: team }, { id: admin, planTier: 'free', currentTeamId: team },
      { id: editor, planTier: 'free', currentTeamId: team }, { id: stranger, planTier: 'free', currentTeamId: team },
    ],
    Team: [{ id: team, owner_id: boss }],
    TeamMember: [{ team_id: team, user_id: boss, role: 'owner' }, { team_id: team, user_id: admin, role: 'admin' }, { team_id: team, user_id: editor, role: 'editor' }],
    SimpleBanners: [{ id: banner, userId: boss, name: '=1+1' }, { id: otherBanner, userId: boss, name: 'Shop' }],
    consent_records: [],
  }
})
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('who may download', () => {
  const access = async (user: string) => exportAccess(db(), user)
  it('the owner and admins, on Business', async () => {
    expect(await access(boss)).toEqual({ access: 'yes', scope: { userId: boss, teamId: team } })
    expect(await access(admin)).toEqual({ access: 'yes', scope: { userId: admin, teamId: team } })
  })
  it('not editors or viewers', async () => {
    expect(await access(editor)).toEqual({ access: 'role' })
    world.tables.TeamMember[2].role = 'viewer'
    expect(await access(editor)).toEqual({ access: 'role' })
  })
  it('not someone who was removed, even while their account still points at the workspace', async () => {
    expect(await access(stranger)).toEqual({ access: 'plan' })
    world.tables.User[3].planTier = 'business'
    expect(await access(stranger)).toEqual({ access: 'yes', scope: { userId: stranger, teamId: null } })
  })
  it.each(['free', 'starter', 'pro_annual', 'pro_lifetime', 'pro'])('not on %s', async (planTier) => {
    world.tables.User[0].planTier = planTier
    expect(await access(boss)).toEqual({ access: 'plan' })
    expect(await access(admin)).toEqual({ access: 'plan' })
  })
})

describe('the file', () => {
  it('has what the page shows, and not the visitor code', async () => {
    record(boss, stamp(0), { page_path: '=cmd()', country: 'unknown', decision: 'custom' })
    const lines = await csv({ userId: boss, teamId: null })
    expect(lines).toEqual(['Consent ID,Time (UTC),Decision,Allowed,Not allowed,Country,Page,Banner', "c1,2027-01-01 00:00:00,Custom,analytics,marketing,,'=cmd(),'=1+1"])
  })
  it('gives every record once, over several pages, also where many share one moment', async () => {
    for (let i = 0; i < 2500; i++) record(boss, stamp(i > 900 && i < 1400 ? 900 : i), { team_id: i % 2 ? team : null })
    for (let i = 0; i < 1200; i++) record(admin, stamp(i * 2), { team_id: team })
    const got = ids(await csv({ userId: boss, teamId: team }))
    expect(got).toHaveLength(3700)
    expect(new Set(got).size).toBe(3700)
  })
  it('is newest first', async () => {
    for (let i = 0; i < 1500; i++) record(boss, stamp((i * 7) % 1500))
    const times = (await csv({ userId: boss, teamId: null })).slice(1).map((line) => line.split(',')[1])
    expect(times).toEqual([...times].sort().reverse())
  })
  it("leaves out other people's records, other banners and other days", async () => {
    record(stranger, stamp(5))
    record(admin, stamp(5))
    const mine = record(boss, '2027-02-02T23:59:59.999+00:00')
    record(boss, '2027-02-03T00:00:00+00:00')
    record(boss, '2027-02-01T23:59:59+00:00')
    record(boss, '2027-02-02T10:00:00+00:00', { banner_id: otherBanner })
    expect(ids(await csv({ userId: boss, teamId: team }, { from: '2027-02-02T00:00:00Z', to: '2027-02-02T23:59:59.999999Z', bannerId: banner }))).toEqual([mine.consent_id])
  })
  it('says so in the last line when it stops early, and not when it just fits', async () => {
    for (let i = 0; i < 5; i++) record(boss, `2027-02-0${i + 1}T10:00:00+00:00`)
    const cut = await csv({ userId: boss, teamId: null }, {}, { records: 3, ms: 60_000 })
    expect(cut).toHaveLength(5)
    expect(cut[4]).toContain(`NOT ALL RECORDS: the next file starts at 2027-02-02T10:00:00.000Z`)
    expect((await csv({ userId: boss, teamId: null }, {}, { records: 5, ms: 60_000 })).join()).not.toContain('NOT ALL RECORDS')
  })
})

it('only the last line of ours says there is more, not a page address with those words', async () => {
  const fake = 'NOT ALL RECORDS: the next file starts at 2020-01-01T00:00:00.000Z'
  const paths = [fake, `/a\r\n${fake}`, `/a\r\n${fake}\r\n`]
  paths.forEach((page_path, n) => record(boss, stamp(10 - n), { page_path, banner_id: 'gone' }))
  const end = async (records: number) => {
    let text = ''
    for await (const piece of consentCsv(db(), { userId: boss, teamId: null }, { from: null, to: END, bannerId: null }, { records, ms: 60_000 })) text += piece
    return nextStart(text)
  }
  expect([await end(1), await end(2), await end(3)]).toEqual(['2027-01-01T00:00:09.000Z', '2027-01-01T00:00:08.000Z', null])
})

describe('the address', () => {
  it('a file that stops early and the ones after it hold every record once, also with many at one moment', async () => {
    for (let i = 0; i < 40; i++) record(boss, i > 5 && i < 25 ? '2027-02-02T10:00:00.123456+00:00' : stamp(i), { team_id: i % 3 ? team : null })
    const got: string[] = []
    let to = END
    for (let files = 0; files < 20; files++) {
      const lines = await csv({ userId: boss, teamId: team }, { to }, { records: 4, ms: 60_000 })
      const next = lines[lines.length - 1].match(/next file starts at (\S+)Z/)?.[1]
      got.push(...ids(next ? lines.slice(0, -1) : lines))
      if (!next) break
      to = `${next}999Z`
    }
    expect(got).toHaveLength(40)
    expect(new Set(got).size).toBe(40)
  })
  it('starts the next file where the last one stopped', async () => {
    record(boss, '2026-02-02T10:00:00.5+00:00')
    record(boss, '2026-02-02T10:00:01+00:00')
    const answer = await get('?start=2026-02-02T10:00:00.500Z')
    expect(ids((await answer.text()).trimEnd().split('\r\n'))).toEqual(['c1'])
    expect((await get('?start=yesterday')).status).toBe(400)
  })
  const get = (query = '') => GET(new Request(`http://x/api/consent-logs/download${query}`) as any)
  it('is not there while the new pricing is off', async () => {
    vi.stubEnv('NEW_PRICING_FROM', '')
    expect((await get()).status).toBe(404)
  })
  it('refuses who may not, bad input and too many', async () => {
    for (const query of ['?from=2027-02-30', '?from=x', '?from=2027-02-02&to=2027-02-01', '?bannerId=1']) expect([query, (await get(query)).status]).toEqual([query, 400])
    world.session = { user: { id: editor } }
    expect((await get()).status).toBe(403)
    world.session = null
    expect((await get()).status).toBe(401)
    world.session = { user: { id: boss } }
    world.allowed = false
    expect((await get()).status).toBe(429)
  })
  it('sends the file', async () => {
    record(boss, '2026-02-02T10:00:00+00:00')
    const answer = await get('?from=2026-02-02&to=2026-02-02')
    expect(answer.headers.get('content-disposition')).toBe('attachment; filename="consent-records-2026-02-02-to-2026-02-02.csv"')
    expect((await answer.text()).split('\r\n')[1]).toContain('c1,')
  })
})
