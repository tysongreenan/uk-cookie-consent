import { beforeEach, expect, it, vi } from 'vitest'
import { fakeSupabase } from '@/lib/test-support/fake-supabase'

// The real session and the real routes, against a fake database and file store.
const h = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, session: null as any, files: {} as Record<string, string>, searchFails: false }))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => fakeSupabase(h.tables).from(table),
    // The live function's rule: this ID, and saved by that person or for that workspace.
    rpc: async (name: string, a: any) => h.searchFails || name !== 'search_consent_records_for_dsar'
      ? { data: null, error: { message: 'timeout' } }
      : { data: h.tables.records.filter((r) => r.consent_id === a.p_consent_id && (r.user_id === a.p_user_id || (a.p_team_id !== null && r.team_id === a.p_team_id))), error: null },
    storage: { from: () => ({
      upload: async (path: string, content: string) => ((h.files[path] = content), { error: null }),
      createSignedUrl: async (path: string) => ({ data: { signedUrl: `https://files.test/${path}` }, error: null }),
    }) },
  }),
}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))
vi.mock('@/lib/audit-log', () => ({ logActivity: vi.fn(), AuditAction: {} }))
vi.mock('@/lib/posthog-server', () => ({ capturePlanned: vi.fn(), identityForUser: async () => ({ distinctId: 'x' }), captureServerException: vi.fn() }))
vi.mock('next-auth', () => ({
  getServerSession: async ({ callbacks }: any) => h.session && callbacks.session({ session: { user: {} }, token: await callbacks.jwt({ token: { ...h.session } }) }),
}))
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://db.invalid')
vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key')

import { NextRequest } from 'next/server'
import { GET as list, POST as create } from './route'
import { GET as open, PATCH as change } from './[id]/route'
import { GET as download } from './[id]/download/route'
import { POST as generate } from './[id]/generate/route'
import { passwordMark } from '@/lib/account-proof'

const OWNERS = '11111111-1111-4111-8111-111111111111'
const TEAMMATES = '22222222-2222-4222-8222-222222222222'
const TEAMMATES_OWN = '33333333-3333-4333-8333-333333333333'
const STRANGERS = '44444444-4444-4444-8444-444444444444'
const UNKNOWN = '55555555-5555-4555-8555-555555555555'

const as = (id: string | null, currentTeamId = 'team-boss') => {
  h.session = id && { id, currentTeamId, userRole: 'owner', planTier: 'pro_annual', iat: Math.floor(Date.now() / 1000), passwordMark: passwordMark('hash') }
}
const ask = (method: string, body?: object) => new NextRequest('https://site.test/api/data-access-requests', { method, headers: { 'x-requested-with': 'test' }, ...(body && { body: JSON.stringify(body) }) })
const params = { params: Promise.resolve({ id: 'req' }) }
const make = async (body: object = {}) => {
  const response = await generate(ask('POST', body), params)
  return { status: response.status, ...(await response.json()) }
}
const request = () => h.tables.data_access_requests[0]

beforeEach(() => {
  h.files = {}
  h.searchFails = false
  const record = (consent_id: string, user_id: string, team_id: string | null) => ({ consent_id, user_id, team_id, hashed_cookie_id: 'f', recorded_at: '2026-12-01T10:00:00Z', decision: 'accept', categories: { analytics: true }, country: 'CA', page_path: '/', banner_id: `of-${user_id}` })
  h.tables = {
    User: ['boss', 'sam', 'vic', 'kim'].map((id) => ({ id, password: 'hash', planTier: id === 'boss' || id === 'kim' ? 'pro_annual' : 'free', currentTeamId: id === 'kim' ? 'team-kim' : 'team-boss' })),
    Team: ['boss', 'sam', 'kim'].map((id) => ({ id: `team-${id}`, name: `${id}’s shop`, owner_id: id, created_at: '2026-01-01' })),
    TeamMember: [
      { team_id: 'team-boss', user_id: 'boss', role: 'owner' }, { team_id: 'team-boss', user_id: 'sam', role: 'admin' }, { team_id: 'team-boss', user_id: 'vic', role: 'viewer' },
      { team_id: 'team-sam', user_id: 'sam', role: 'owner' }, { team_id: 'team-kim', user_id: 'kim', role: 'owner' },
    ],
    // Records made before their owner had picked a workspace have none.
    records: [record(OWNERS, 'boss', null), record(TEAMMATES, 'sam', 'team-boss'), record(TEAMMATES_OWN, 'sam', 'team-sam'), record(STRANGERS, 'kim', 'team-kim')],
    data_access_requests: [{
      // Logged by a teammate who also has a workspace of their own.
      id: 'req', team_id: 'team-boss', organization_user_id: 'sam', subject_identifier_type: 'ip', subject_identifier_value: '203.0.113.50',
      status: 'identity_verified', report_format: 'json', deadline_at: '2027-01-15T04:59:59Z', updated_at: '2026-12-20T00:00:00Z', created_at: '2026-12-16T00:00:00Z', deleted_at: null,
    }],
  }
})

it.each(['boss', 'sam'])('%s finds a choice saved for this workspace, and the report shows it', async (who) => {
  as(who)
  for (const id of [OWNERS, TEAMMATES]) {
    request().status = 'identity_verified'
    expect(await make({ consentId: id })).toMatchObject({ status: 200, data: { status: 'completed', recordsFound: 1, result: '1 saved choice found' } })
    expect(h.files['team-boss/req/report.json']).toContain(id)
  }
})

it.each([['another customer’s', STRANGERS], ['a teammate’s, from their own workspace', TEAMMATES_OWN], ['nobody’s', UNKNOWN]])('%s ID finds nothing, says so, and leaves the request open', async (_, consentId) => {
  as('sam')
  expect(await make({ consentId })).toMatchObject({ status: 404, code: 'no_record', error: 'No record with this ID in this workspace.' })
  expect(request().status).toBe('identity_verified')
  expect(h.files).toEqual({})

  expect(await make({ consentId, reportNothingFound: true })).toMatchObject({ status: 200, data: { recordsFound: 0, result: 'No record with this ID' } })
  expect(h.files['team-boss/req/report.json']).toContain('No record with this ID')
})

it('a search that fails, or something that isn’t an ID, makes no report', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  as('boss')
  expect(await make({ consentId: 'jean@example.test', reportNothingFound: true })).toMatchObject({ status: 400 })
  h.searchFails = true
  expect(await make({ consentId: OWNERS, reportNothingFound: true })).toMatchObject({ status: 500 })
  expect(request().status).toBe('identity_verified')
  expect(h.files).toEqual({})
})

it('without an ID the report says that nothing was searched', async () => {
  as('boss')
  h.searchFails = true
  expect(await make()).toMatchObject({ status: 200, data: { recordsFound: 0, result: expect.stringMatching(/^No search was done/) } })
})

it('one that failed can be tried again, and a finished one can’t be made twice', async () => {
  as('boss')
  request().status = 'failed'
  expect(await make({ consentId: OWNERS })).toMatchObject({ status: 409 })
  expect((await change(ask('PATCH', { status: 'identity_verified' }), params)).status).toBe(200)
  expect(await make({ consentId: OWNERS })).toMatchObject({ status: 200 })
  expect(await make()).toMatchObject({ status: 409 })
  expect(h.files['team-boss/req/report.json']).toContain(OWNERS)
})

it('only the owner and admins can search or open a report', async () => {
  const reach = async () => [(await make({ consentId: OWNERS })).status, (await download(ask('GET'), params)).status]
  as('vic')
  expect(await reach()).toEqual([403, 403])
  as('kim', 'team-boss')
  expect(await reach()).toEqual([404, 404])
  expect((await open(ask('GET'), params)).status).toBe(404)
  as(null)
  expect(await reach()).toEqual([401, 401])
  expect(h.files).toEqual({})

  as('boss')
  expect(await reach()).toEqual([200, 200])
  h.tables.TeamMember = h.tables.TeamMember.filter((m) => m.user_id !== 'sam')
  as('sam')
  expect(await reach()).toEqual([403, 403])
})

it('requests from before still open with their deadline, but a new one is under a name or email', async () => {
  as('boss')
  const { data } = await (await list(ask('GET'))).json()
  expect(data).toEqual([expect.objectContaining({ id: 'req', subjectIdentifierType: 'ip', deadlineAt: '2027-01-15T04:59:59Z' })])
  const add = async (subjectIdentifierType: string) => (await create(ask('POST', { subjectIdentifierType, subjectIdentifierValue: 'Jean', subjectEmail: 'jean@example.test' }))).status
  expect(await add('ip')).toBe(400)
  expect(await add('name')).toBe(201)
})
