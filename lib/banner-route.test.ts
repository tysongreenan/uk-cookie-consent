/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const JSDOM = (globalThis as any).jsdom.constructor

// The banner.js route, against a fake database. Rows are keyed by table, then by the id the route
// looks up; a row can be { error } to make that lookup fail.
const BANNER_ID = '11111111-1111-4111-8111-111111111111'
let rows: Record<string, Record<string, { data?: any; error?: any }>> = {}

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => ({
      select: (cols: string) => ({
        eq: (_col: string, id: string) => ({
          single: async () => (cols === '"updatedAt"' ? rows.meta?.[id] : undefined) ?? rows[table]?.[id] ?? { data: null, error: { code: 'PGRST116', message: 'no rows' } },
        }),
      }),
    }),
  }),
}))
vi.mock('@/lib/rate-limit', () => ({
  RateLimit: class { async check() { return { allowed: true, remaining: 99, resetTime: Date.now() + 60000 } } },
}))

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://db.example'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key'

const config = {
  compliance: {}, name: 'Test', position: 'bottom', theme: 'light', language: 'auto',
  colors: { background: '#fff', text: '#111', button: '#3b82f6', buttonText: '#ffffff', link: '#3b82f6' },
  text: { title: 'We use cookies', message: 'This website uses cookies.', acceptButton: 'Accept', rejectButton: 'Decline', preferencesButton: 'Preferences' },
  behavior: { autoShow: true, dismissOnScroll: false, showPreferences: true, cookieExpiry: 365 },
  branding: { logo: { enabled: false, url: '', position: 'left', maxWidth: 120, maxHeight: 40 }, privacyPolicy: { url: '', text: '', openInNewTab: true, required: false }, footerLink: { enabled: true, text: 'Cookie Settings', position: 'floating', floatingPosition: 'bottom-left', style: 'floating' } },
  layout: { width: 'full', borderRadius: 8, padding: 20, margin: 20, shadow: 'medium', animation: 'fade' },
  scripts: { strictlyNecessary: [], functionality: [], trackingPerformance: [], targetingAdvertising: [] },
  advanced: { googleConsentMode: true, customCSS: '', customJS: '' },
}
const updatedAt = '2026-12-01T00:00:00.000Z'

function setDb(user: { data?: any; error?: any }, extra: typeof rows = {}) {
  rows = {
    SimpleBanners: { [BANNER_ID]: { data: { id: BANNER_ID, name: 'Test', config, isActive: true, updatedAt, userId: 'owner' } } },
    User: { owner: user },
    ...extra,
  }
}

async function get(headers: Record<string, string> = {}) {
  const { GET } = await import('@/app/api/v1/banner.js/route')
  return GET(new NextRequest(`https://www.cookie-banner.ca/api/v1/banner.js?id=${BANNER_ID}`, { headers }))
}

const boom = { code: '08006', message: 'connection failure' }
const paidOwner = { data: { currentTeamId: null, planTier: 'pro', featureFreezeDate: null } }

describe('banner.js caching when the plan lookup fails', () => {
  beforeEach(() => setDb(paidOwner))

  it('is cached at the CDN when the lookups succeed', async () => {
    const res = await get()
    expect(res.headers.get('Vercel-CDN-Cache-Control')).toContain('s-maxage')
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=3600')
  })

  it('is not cached anywhere when the owner lookup errors', async () => {
    setDb({ error: boom })
    const res = await get()
    expect(res.status).toBe(200)
    expect(res.headers.get('Cache-Control')).toContain('no-store')
    expect(res.headers.get('Vercel-CDN-Cache-Control')).toBeNull()
  })

  it('is not cached anywhere when the team or team-owner lookup errors', async () => {
    setDb({ data: { currentTeamId: 't1', planTier: 'free', featureFreezeDate: null } }, { Team: { t1: { error: boom } } })
    expect((await get()).headers.get('Vercel-CDN-Cache-Control')).toBeNull()
    setDb({ data: { currentTeamId: 't1', planTier: 'free', featureFreezeDate: null } }, { Team: { t1: { data: { owner_id: 'boss' } } }, User: { owner: { data: { currentTeamId: 't1', planTier: 'free' } }, boss: { error: boom } } } as any)
    expect((await get()).headers.get('Vercel-CDN-Cache-Control')).toBeNull()
  })

  it('stays cacheable when a row is simply missing (deleted team), so it does not hit the database on every view', async () => {
    setDb({ data: { currentTeamId: 'gone', planTier: 'pro', featureFreezeDate: null } })
    expect((await get()).headers.get('Vercel-CDN-Cache-Control')).toContain('s-maxage')
  })

  // The early 304 runs before any plan lookup. This is the later one, reached when the quick
  // updatedAt read finds nothing but the full banner read works.
  it('sends no-store on the 304 that follows the lookups', async () => {
    setDb({ error: boom }, { meta: { [BANNER_ID]: { error: boom } } })
    const etag = `"${BANNER_ID}-${new Date(updatedAt).getTime()}-unknown--dev"`
    const res = await get({ 'if-none-match': etag })
    expect(res.status).toBe(304)
    expect(res.headers.get('Cache-Control')).toContain('no-store')
  })
})

describe('banner.js stats events', () => {
  beforeEach(() => setDb(paidOwner))

  it('counts Confirm with every optional category off as a reject', async () => {
    const script = await (await get()).text()
    const { window } = new JSDOM('<!doctype html><body></body>', { runScripts: 'dangerously', url: 'https://shop.example/' })
    const w = window as any
    w.scrollTo = () => {}
    const sent: any[] = []
    w.Blob = function (parts: string[]) { this.parts = parts }
    Object.defineProperty(w.navigator, 'sendBeacon', { value: (url: string, blob: any) => { if (url.endsWith('/track')) sent.push(...JSON.parse(blob.parts[0]).events); return true } })
    w.eval(script)
    if (w.document.readyState === 'loading') await new Promise((done) => w.addEventListener('DOMContentLoaded', done))
    w.showCookiePreferences()
    w.document.getElementById('cookie-confirm-choices-btn').click()
    expect(sent.map((e) => e.type)).toEqual(['impression', 'reject'])
  })

  it('still counts Confirm with a category on as custom', async () => {
    const script = await (await get()).text()
    const { window } = new JSDOM('<!doctype html><body></body>', { runScripts: 'dangerously', url: 'https://shop.example/' })
    const w = window as any
    w.scrollTo = () => {}
    const sent: any[] = []
    w.Blob = function (parts: string[]) { this.parts = parts }
    Object.defineProperty(w.navigator, 'sendBeacon', { value: (url: string, blob: any) => { if (url.endsWith('/track')) sent.push(...JSON.parse(blob.parts[0]).events); return true } })
    w.eval(script)
    if (w.document.readyState === 'loading') await new Promise((done) => w.addEventListener('DOMContentLoaded', done))
    w.showCookiePreferences()
    w.document.getElementById('cookie-performance-toggle-modal').click()
    w.document.getElementById('cookie-confirm-choices-btn').click()
    expect(sent.map((e) => e.type)).toEqual(['impression', 'custom'])
  })
})
