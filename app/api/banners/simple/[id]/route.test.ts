import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

import { fakeSupabase } from '@/lib/test-support/fake-supabase'

// Who may view, edit, switch and delete a banner, against a fake database.
// One workspace: owner, admin, editor, second editor and viewer each have a banner.
const h = vi.hoisted(() => ({
  user: null as null | Record<string, unknown>,
  tables: {} as Record<string, any[]>,
  invalidated: [] as string[],
}))

vi.mock('next-auth', () => ({ getServerSession: async () => (h.user ? { user: h.user } : null) }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('@supabase/supabase-js', () => {
  const owned = (args: any) =>
    h.tables.SimpleBanners.find((b) => b.id === args.banner_id && b.userId === args.user_id)
  const client = {
    from: (table: string) => fakeSupabase(h.tables).from(table),
    rpc: (name: string, args: any) =>
      fakeSupabase(h.tables, {
        toggle_banner_active: (a) => !!owned(a) && !!Object.assign(owned(a), { isActive: a.is_active }),
        update_banner_simple: (a) => Object.assign(owned(a), { name: a.banner_name, config: a.banner_config }),
        delete_banner_simple: (a) => {
          h.tables.SimpleBanners = h.tables.SimpleBanners.filter((b) => b !== owned(a))
        },
      }).rpc(name, args),
  }
  return { createClient: () => client }
})
vi.mock('@/lib/audit-log', () => ({ logActivity: vi.fn(), AuditAction: {} }))
vi.mock('@/lib/banner-cache', () => ({
  invalidateBannerCache: async (id: string) => void h.invalidated.push(id),
}))

const TEAM = 'team-1'
const member = (user_id: string, role: string, team_id = TEAM) => ({ id: `${team_id}-${user_id}`, team_id, user_id, role })
const banner = (userId: string) => ({ id: `${userId}-banner`, userId, name: 'Before', isActive: true, config: {} })

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://db.invalid')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key')
  h.invalidated = []
  h.tables = {
    TeamMember: [
      member('owner', 'owner'),
      member('admin', 'admin'),
      member('editor', 'editor'),
      member('viewer', 'viewer'),
      // The viewer owns a workspace of their own too.
      member('viewer', 'owner', 'team-2'),
    ],
    SimpleBanners: ['owner', 'viewer', 'editor', 'removed', 'stranger'].map(banner),
  }
})

/** The session may carry an old role, so by default it claims to be an owner. */
const signIn = (id: string, currentTeamId: string | null = TEAM) => {
  h.user = { id, currentTeamId, userRole: 'owner', planTier: 'pro' }
}
const call = async (method: 'GET' | 'PUT' | 'DELETE', id: string, body?: object) => {
  const route = await import('./route')
  const request = new NextRequest(`https://x/api/banners/simple/${id}`, {
    method,
    body: body && JSON.stringify(body),
  })
  const response = await route[method](request, { params: Promise.resolve({ id }) })
  return { status: response.status, body: await response.json() }
}
const stored = (id: string) => h.tables.SimpleBanners.find((b) => b.id === id)

const view = (id: string) => call('GET', id)
const save = (id: string) => call('PUT', id, { name: 'After', config: { name: 'After' } })
const switchOff = (id: string) => call('PUT', id, { isActive: false })
const remove = (id: string) => call('DELETE', id)

describe("a teammate's banner", () => {
  it.each([
    ['owner', 200, 200],
    ['admin', 200, 200],
    ['editor', 200, 403],
    ['viewer', 403, 403],
    ['removed', 404, 404],
    ['stranger', 404, 404],
  ])('%s: edit and switch %i, delete %i', async (who, edit, del) => {
    // The banner belongs to a teammate for everyone but the workspace owner.
    const id = who === 'owner' ? 'editor-banner' : 'owner-banner'
    signIn(who)

    expect((await view(id)).status).toBe(edit === 404 ? 404 : 200)

    expect((await save(id)).status).toBe(edit)
    expect(stored(id).name).toBe(edit === 200 ? 'After' : 'Before')

    expect((await switchOff(id)).status).toBe(edit)
    expect(stored(id).isActive).toBe(edit !== 200)

    expect((await remove(id)).status).toBe(del)
    expect(stored(id) === undefined).toBe(del === 200)

    if (edit !== 200) expect(h.invalidated).toEqual([])
  })

  it('says why, in words the dashboard can show', async () => {
    signIn('viewer')
    expect((await save('owner-banner')).body.error).toMatch(/view-only access/)
    expect((await switchOff('owner-banner')).body.error).toMatch(/view-only access/)
    signIn('editor')
    expect((await remove('owner-banner')).body.error).toMatch(/Editors can't delete/)
  })

  it("uses the role in the workspace that gives access, not one from another workspace", async () => {
    signIn('viewer', 'team-2')
    expect((await save('owner-banner')).status).toBe(404)
    signIn('viewer', TEAM)
    expect((await save('owner-banner')).status).toBe(403)
  })
})

describe('your own banner', () => {
  it.each([
    ['a viewer in the shared workspace', 'viewer', TEAM],
    ['an editor in the shared workspace', 'editor', TEAM],
    ['someone removed from the workspace they had open', 'removed', TEAM],
    ['someone with no workspace', 'stranger', null],
  ])('%s can edit, switch and delete it', async (_label, who, team) => {
    const id = `${who}-banner`
    signIn(who, team)
    expect((await view(id)).status).toBe(200)
    expect((await save(id)).status).toBe(200)
    expect((await switchOff(id)).status).toBe(200)
    expect((await remove(id)).status).toBe(200)
    expect(stored(id)).toBeUndefined()
  })
})

it('asks people to sign in', async () => {
  h.user = null
  expect((await save('owner-banner')).status).toBe(401)
  expect((await remove('owner-banner')).status).toBe(401)
})
