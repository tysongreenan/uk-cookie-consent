import { beforeEach, expect, it, vi } from 'vitest'
import { fakeSupabase } from '@/lib/test-support/fake-supabase'

// The real session callbacks and the real routes, against a fake database.
const h = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, session: null as any, down: null as null | string, asked: [] as any[], reads: 0 }))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      h.reads++
      const query = fakeSupabase(h.tables).from(table)
      if (table === h.down) query.single = query.maybeSingle = async () => ({ data: null, error: { message: 'down' } })
      return query
    },
    rpc: async (name: string, args: any) => {
      h.asked.push({ name, ...args })
      return { data: name === 'count_consent_logs' ? 0 : [], error: null }
    },
  }),
}))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))
vi.mock('@/lib/audit-log', () => ({ logActivity: vi.fn(), AuditAction: {} }))
vi.mock('@/lib/posthog-server', () => ({ capturePlanned: vi.fn(), identityForUser: async () => ({ distinctId: 'x' }), captureServerException: vi.fn() }))
vi.mock('next-auth', () => ({
  getServerSession: async ({ callbacks }: any) => {
    // The cookie is saved again after each request.
    const token = (h.session = await callbacks.jwt({ token: { ...h.session } }))
    return callbacks.session({ session: { user: {} }, token })
  },
}))

vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://db.invalid')
vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key')

import { getServerSession } from 'next-auth'
import { NextRequest } from 'next/server'
import { GET as consentLogs } from '@/app/api/consent-logs/route'
import { GET as dataRequests } from '@/app/api/data-access-requests/route'
import { POST as invite } from '@/app/api/workspace/invitations/route'
import { DELETE as removeMember } from '@/app/api/teams/[teamId]/members/[memberId]/route'
import { passwordMark } from '@/lib/account-proof'
import { authOptions } from '@/lib/auth'
import { resolveEffectivePlan } from '@/lib/team-permissions'

const signedIn = (id: string, currentTeamId: string | null, userRole = 'owner', planTier = 'pro_annual') => {
  h.session = { id, currentTeamId, userRole, planTier, iat: Math.floor(Date.now() / 1000), passwordMark: passwordMark('hash') }
}
const session = async () => (await getServerSession(authOptions))!.user
const get = (path: string) => new NextRequest(`https://site.test${path}`)
const stored = (id: string) => h.tables.User.find((u) => u.id === id)!
const leaveTeam = () => (h.tables.TeamMember = h.tables.TeamMember.filter((m) => m.id !== 'm-sam'))

beforeEach(() => {
  h.down = null
  h.asked = []
  h.tables = {
    User: [
      { id: 'boss', password: 'hash', planTier: 'pro_annual', currentTeamId: 'team-boss' },
      { id: 'sam', password: 'hash', planTier: 'free', currentTeamId: 'team-boss' },
      { id: 'kim', password: 'hash', planTier: 'pro_annual', currentTeamId: null },
    ],
    Team: [
      { id: 'team-boss', owner_id: 'boss', created_at: '2026-01-01' },
      { id: 'team-sam', owner_id: 'sam', created_at: '2026-01-02' },
      { id: 'team-kim', owner_id: 'kim', created_at: '2026-01-03' },
    ],
    TeamMember: [
      { id: 'm-boss', team_id: 'team-boss', user_id: 'boss', role: 'owner' },
      { id: 'm-sam', team_id: 'team-boss', user_id: 'sam', role: 'admin' },
      { id: 'm-own', team_id: 'team-sam', user_id: 'sam', role: 'owner' },
      { id: 'm-kim', team_id: 'team-kim', user_id: 'kim', role: 'owner' },
    ],
    TeamInvitation: [],
    DataAccessRequest: [],
  }
})

it('a member works in the workspace, with its owner’s plan and their own role', async () => {
  signedIn('sam', 'team-boss', 'viewer')
  expect(await session()).toMatchObject({ currentTeamId: 'team-boss', userRole: 'admin', planTier: 'pro_annual' })
  expect((await consentLogs(get('/api/consent-logs'))).status).toBe(200)
  expect(h.asked[0]).toMatchObject({ name: 'get_consent_logs', p_user_id: 'sam', p_team_id: 'team-boss' })
})

it('an owner works in it too, also when they are not listed as a member', async () => {
  h.tables.TeamMember = h.tables.TeamMember.filter((m) => m.user_id !== 'boss')
  signedIn('boss', 'team-boss')
  expect(await session()).toMatchObject({ currentTeamId: 'team-boss', userRole: 'owner', planTier: 'pro_annual' })
  expect((await consentLogs(get('/api/consent-logs'))).status).toBe(200)
  expect(h.asked[0]).toMatchObject({ p_team_id: 'team-boss' })
})

it.each([['cleared', null], ['still set', 'team-boss']])('a session follows a change of membership at once, with the stored workspace %s', async (_, pointer) => {
  signedIn('sam', 'team-boss', 'admin')
  leaveTeam()
  stored('sam').currentTeamId = pointer
  expect(await session()).toMatchObject({ currentTeamId: 'team-sam', userRole: 'owner', planTier: 'free' })

  expect((await consentLogs(get('/api/consent-logs'))).status).toBe(403)
  expect((await dataRequests(get('/api/data-access-requests') as any)).status).toBe(403)
  await invite(new NextRequest('https://site.test/api/workspace/invitations', { method: 'POST', body: JSON.stringify({ email: 'new@example.test' }) }))
  expect(h.tables.TeamInvitation).toEqual([])
})

it('someone with a plan of their own carries on in their own account', async () => {
  stored('sam').planTier = 'pro_annual'
  signedIn('sam', 'team-boss', 'admin')
  leaveTeam()
  expect((await consentLogs(get('/api/consent-logs'))).status).toBe(200)
  expect(h.asked.map((a) => a.p_team_id)).toEqual(['team-sam', 'team-sam'])
})

it('removing a member moves their session with it', async () => {
  signedIn('boss', 'team-boss')
  const response = await removeMember(new NextRequest('https://site.test', { method: 'DELETE' }), { params: Promise.resolve({ teamId: 'team-boss', memberId: 'm-sam' }) })
  expect(response.status).toBe(200)
  expect(stored('sam').currentTeamId).toBe('team-sam')
  signedIn('sam', 'team-boss', 'admin')
  expect(await session()).toMatchObject({ currentTeamId: 'team-sam', planTier: 'free' })
})

it('an invitation nobody accepted opens nothing', async () => {
  leaveTeam()
  h.tables.TeamInvitation = [{ team_id: 'team-boss', email: 'sam@example.test', status: 'pending' }]
  signedIn('sam', 'team-boss')
  expect((await session()).currentTeamId).toBe('team-sam')
})

it('an account without a stored workspace keeps the one it signed in to', async () => {
  signedIn('kim', 'team-kim')
  expect(await session()).toMatchObject({ currentTeamId: 'team-kim', userRole: 'owner', planTier: 'pro_annual' })
})

it('when membership can’t be read, they stay signed in without a workspace, and get it back after', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  stored('sam').currentTeamId = null
  signedIn('sam', 'team-boss', 'admin')
  h.down = 'TeamMember'
  expect(await session()).toMatchObject({ id: 'sam', currentTeamId: null })
  expect(await resolveEffectivePlan('boss', 'team-boss')).toMatchObject({ planTier: 'pro_annual' })
  h.down = null
  expect((await session()).currentTeamId).toBe('team-boss')
})

it('the plan follows membership', async () => {
  expect(await resolveEffectivePlan('sam', 'team-boss')).toMatchObject({ planTier: 'pro_annual' })
  leaveTeam()
  expect(await resolveEffectivePlan('sam', 'team-boss')).toMatchObject({ planTier: 'free' })
})

it('knowing who is asking takes 3 reads, or 5 in someone else’s workspace', async () => {
  signedIn('boss', 'team-boss')
  h.reads = 0
  await session()
  expect(h.reads).toBe(3)
  // The owner's plan and freeze date.
  signedIn('sam', 'team-boss')
  h.reads = 0
  await session()
  expect(h.reads).toBe(5)
})
