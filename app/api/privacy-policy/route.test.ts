import { beforeEach, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

import { fakeSupabase } from '@/lib/test-support/fake-supabase'

// Saving a policy stores clean HTML, against a fake database.
const h = vi.hoisted(() => ({ tables: {} as Record<string, any[]> }))

vi.mock('next-auth', () => ({ getServerSession: async () => ({ user: { id: 'author' } }) }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ from: (table: string) => fakeSupabase(h.tables).from(table) }),
}))

const sent = '<h2 id="contact" onclick="run()">Contact</h2><script>run()</script>'
const clean = '<h2 id="contact">Contact</h2>'
const request = (method: string, body?: object) =>
  new NextRequest('https://x/api/privacy-policy', { method, body: body && JSON.stringify(body) })

beforeEach(() => {
  h.tables = { User: [{ id: 'author', planTier: 'pro' }], TeamMember: [], privacy_policies: [], privacy_policy_versions: [] }
})

it('cleans a new policy and its first version', async () => {
  const { POST } = await import('./route')
  const response = await POST(request('POST', { name: 'Mine', inputs: {}, content_html: sent }))
  expect(response.status).toBe(201)
  expect((await response.json()).contentHtml).toBe(clean)
  expect(h.tables.privacy_policies[0].content_html).toBe(clean)
  expect(h.tables.privacy_policy_versions[0].content_html).toBe(clean)
})

it('cleans edits, and policies saved earlier when they are read', async () => {
  const id = '11111111-1111-4111-8111-111111111111'
  const props = { params: Promise.resolve({ id }) }
  h.tables.privacy_policies = [{ id, user_id: 'author', name: 'Mine', inputs: {}, version: 1, content_html: sent }]
  const { GET, PUT } = await import('./[id]/route')
  const { POST: publish } = await import('./[id]/publish/route')

  expect((await (await GET(request('GET'), props)).json()).contentHtml).toBe(clean)
  expect((await (await publish(request('POST', { slug: 'acme-media' }), props)).json()).contentHtml).toBe(clean)

  // A rename leaves the stored text alone: it is cleaned whenever it is shown.
  expect((await (await PUT(request('PUT', { name: 'New name' }), props)).json()).contentHtml).toBe(clean)
  expect(h.tables.privacy_policies[0].content_html).toBe(sent)

  expect((await PUT(request('PUT', { content_html: { not: 'text' } }), props)).status).toBe(400)
  expect((await PUT(request('PUT', { content_html: `<p>New</p>${sent}` }), props)).status).toBe(200)
  expect(h.tables.privacy_policies[0].content_html).toBe(`<p>New</p>${clean}`)
})
