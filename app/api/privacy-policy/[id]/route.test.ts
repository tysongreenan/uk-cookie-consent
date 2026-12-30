import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

import { fakeSupabase } from '@/lib/test-support/fake-supabase'

// Who may view, edit, publish and delete a workspace's policy, against a fake database.
const h = vi.hoisted(() => ({ user: null as null | Record<string, unknown>, tables: {} as Record<string, any[]> }))

vi.mock('next-auth', () => ({ getServerSession: async () => ({ user: h.user }) }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ from: (table: string) => fakeSupabase(h.tables).from(table) }),
}))

const ID = '11111111-1111-4111-8111-111111111111'
const PEOPLE = ['author', 'admin', 'editor', 'viewer', 'stranger']

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://db.invalid')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key')
  h.tables = {
    User: PEOPLE.map((id) => ({ id, planTier: 'pro' })),
    TeamMember: ['admin', 'editor', 'viewer'].map((role) => ({ team_id: 'team-1', user_id: role, role })),
    privacy_policies: [
      { id: ID, user_id: 'author', team_id: 'team-1', name: 'Before', inputs: {}, status: 'draft', version: 1, content_html: '<p>Hi</p>' },
    ],
    privacy_policy_versions: [],
  }
})

const props = { params: Promise.resolve({ id: ID }) }
const request = (method: string, body?: object) =>
  new NextRequest(`https://x/api/privacy-policy/${ID}`, { method, body: body && JSON.stringify(body) })

describe('a policy', () => {
  it.each([
    ['author', 200, 200, 200],
    ['admin', 200, 200, 200],
    ['editor', 200, 200, 403],
    ['viewer', 200, 403, 403],
    ['stranger', 403, 403, 403],
  ])('%s: view %i, edit and publish %i, delete %i', async (who, view, edit, del) => {
    const { GET, PUT, DELETE } = await import('./route')
    const { POST: publish } = await import('./publish/route')
    h.user = { id: who }

    expect((await GET(request('GET'), props)).status).toBe(view)

    expect((await PUT(request('PUT', { name: 'After' }), props)).status).toBe(edit)
    expect(h.tables.privacy_policies[0].name).toBe(edit === 200 ? 'After' : 'Before')

    expect((await publish(request('POST', { slug: 'acme-media' }), props)).status).toBe(edit)
    expect(h.tables.privacy_policies[0].status).toBe(edit === 200 ? 'published' : 'draft')

    expect((await DELETE(request('DELETE'), props)).status).toBe(del)
    expect(h.tables.privacy_policies).toHaveLength(del === 200 ? 0 : 1)
  })
})
