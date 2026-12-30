import { afterEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

// The real database client with a network that never answers. The customer's page
// waits for banner.js, so a slow database must not hold it up.

const USER = '11111111-1111-4111-8111-111111111111'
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

async function load(bannerId: string, slowTable: string) {
  const rows: Record<string, object> = {
    SimpleBanners: { id: bannerId, name: 'T', isActive: true, userId: USER, config },
    User: { planTier: 'pro', currentTeamId: null },
  }
  vi.stubGlobal('fetch', (input: string | URL, init: RequestInit) => {
    const table = new URL(String(input)).pathname.split('/').pop()!
    if (table !== slowTable) return Promise.resolve(Response.json(table === 'banner_stats' ? [] : rows[table]))
    return new Promise((_, reject) => init.signal!.addEventListener('abort', () => reject(init.signal!.reason)))
  })
  const { GET } = await import('@/app/api/v1/banner.js/route')
  const start = Date.now()
  const res = await GET(new NextRequest(`https://x/api/v1/banner.js?id=${bannerId}`))
  return { res, ms: Date.now() - start }
}

describe('banner.js when the database never answers', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('gives up on the banner after about 2 seconds, and leaves the CDN copy alone', async () => {
    const { res, ms } = await load('22222222-2222-4222-8222-222222222222', 'SimpleBanners')
    expect(res.status).toBe(503)
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect(res.headers.get('Vercel-CDN-Cache-Control')).toBeNull()
    expect(ms).toBeLessThan(3500)
  })

  it.each(['User', 'banner_stats'])('serves the banner without storing it when only %s is slow', async (table) => {
    const { res, ms } = await load('33333333-3333-4333-8333-333333333333', table)
    expect(res.status).toBe(200)
    expect(res.headers.get('Cache-Control')).toContain('no-store')
    expect(res.headers.get('Vercel-CDN-Cache-Control')).toBeNull()
    expect(ms).toBeLessThan(3500)
  })
})
