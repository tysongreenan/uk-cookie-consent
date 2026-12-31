/**
 * @vitest-environment jsdom
 */
import { Blob } from 'buffer'
import { webcrypto } from 'crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

// What real banner scripts send, posted to the real endpoints against a fake
// database. A visitor's browser never hears about a refusal, so a payload that
// stops being accepted here is a consent record lost without a sound.

const JSDOM = (globalThis as any).jsdom.constructor
const USER = '11111111-1111-4111-8111-111111111111'
const BANNER = '22222222-2222-4222-8222-222222222222'
let tables: Record<string, any[]> = {}
let saved: any[] = []
let rpcs: { fn: string; args: any }[] = []

const cache = vi.hoisted(() => new Map<string, any>())
vi.mock('@vercel/functions', () => ({
  waitUntil: () => {},
  getCache: () => ({ get: async (key: string) => cache.get(key) ?? null, set: async (key: string, value: any) => { cache.set(key, value) } }),
}))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      let rows = tables[table] ?? []
      const q: any = {
        select: () => q,
        eq: (column: string, value: string) => { rows = rows.filter((r) => r[column] === value); return q },
        gte: async () => ({ data: rows, error: null }),
        single: async () => rows[0]
          ? { data: structuredClone(rows[0]), error: null }
          : { data: null, error: { code: 'PGRST116', message: 'no rows' } },
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
        insert: async (row: any) => { saved.push(row); return { error: null } },
      }
      return q
    },
    rpc: async (fn: string, args: any) => { rpcs.push({ fn, args }); return { error: null } },
  }),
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

const endpoints = {
  'consent-log': () => import('@/app/api/v1/consent-log/route'),
  track: () => import('@/app/api/v1/track/route'),
}
async function deliver(url: string, body: string) {
  const { POST } = await endpoints[url.split('/').pop() as keyof typeof endpoints]()
  const res = await POST(new NextRequest(url, { method: 'POST', body, headers: { 'Content-Type': 'text/plain', 'x-vercel-ip-country': 'CA' } }))
  return { status: res.status, body: await res.json() }
}

/** Runs today's banner.js on a page, does something there, and posts whatever it sent. */
async function visit(page: string, act: (window: any) => void) {
  const { GET } = await import('@/app/api/v1/banner.js/route')
  const script = await (await GET(new NextRequest(`https://www.cookie-banner.ca/api/v1/banner.js?id=${BANNER}`))).text()
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: page, runScripts: 'outside-only', pretendToBeVisual: true })
  const { window } = dom
  const sent: { url: string; blob: Blob }[] = []
  // The page's own objects belong to jsdom; hand it Node's versions of what it lacks.
  Object.defineProperty(window, 'crypto', {
    value: {
      getRandomValues: (a: any) => { a.set(webcrypto.getRandomValues(new Uint8Array(a.length))); return a },
      subtle: { digest: (name: string, data: any) => webcrypto.subtle.digest(name, new Uint8Array(data)) },
    },
  })
  window.TextEncoder = TextEncoder
  window.Uint8Array = Uint8Array
  window.Blob = Blob
  window.console = { log() {}, debug() {}, warn() {}, error() {}, info() {} }
  window.navigator.sendBeacon = (url: string, blob: Blob) => { sent.push({ url, blob }); return true }
  window.Math.random = () => 0.01 // always among the 1 in 20 a busy banner reports
  window.scrollTo = () => {}
  window.eval(script)
  await new Promise((r) => setTimeout(r, 150))
  act(window)
  await new Promise((r) => setTimeout(r, 150))
  const results = []
  for (const { url, blob } of sent) results.push({ url, ...(await deliver(url, await blob.text())) })
  return results
}
const click = (selector: string) => (window: any) => window.document.querySelector(selector).click()

beforeEach(() => {
  cache.clear()
  saved = []
  rpcs = []
  tables = {
    User: [{ id: USER, planTier: 'pro_annual', featureFreezeDate: null, currentTeamId: null }],
    SimpleBanners: [{ id: BANNER, name: 'Test', userId: USER, isActive: true, updatedAt: '2026-01-01T00:00:00Z', config }],
    banner_stats: [],
  }
})

describe('what today\'s banner script sends', () => {
  it.each([
    ['accept', '#cookie-accept-btn', true],
    ['reject', '#cookie-reject-btn', false],
  ])('%s is saved, with its statistics', async (decision, button, on) => {
    const results = await visit('https://shop.example/fr/produits/cr%C3%A8me-%27a%27?utm_source=News%20Letter#top', click(button))
    expect(results.map((r) => [r.url.split('/').pop(), r.status, r.body])).toEqual([
      ['track', 200, { success: true }], ['consent-log', 200, { success: true }],
    ])
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({
      user_id: USER, banner_id: BANNER, decision, country: 'CA', page_path: '/fr/produits/cr%C3%A8me-%27a%27',
      categories: { analytics: on, marketing: on, functionality: on },
    })
    expect(rpcs.map((r) => [r.fn, r.args.p_events.map((e: any) => e.type)])).toEqual([
      ['record_banner_events', ['impression', decision]],
    ])
  })

  it('a very long address is saved too', async () => {
    await visit('https://shop.example/' + '%E2%82%AC'.repeat(400), click('#cookie-accept-btn'))
    expect(saved).toHaveLength(1)
    expect(saved[0].page_path).toHaveLength(200)
  })

  it('a busy banner still saves every record, and its sampled statistics', async () => {
    tables.banner_stats = [{ user_id: USER, banner_id: BANNER, impressions: 5_000_000 }]
    await visit('https://shop.example/products/a/b', click('#cookie-accept-btn'))
    expect(saved).toHaveLength(1)
    expect(saved[0].page_path).toBe('/products/a/b')
    expect(rpcs.flatMap((r) => r.args.p_events.map((e: any) => e.weight))).toEqual([20, 20])
  })

  it('a choice made in Preferences is saved', async () => {
    await visit('https://shop.example/', (window) => {
      click('#cookie-preferences-btn')(window)
      window.document.querySelector('#cookie-performance-toggle-modal').checked = true
      click('#cookie-confirm-choices-btn')(window)
    })
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({ decision: 'custom', categories: { analytics: true } })
  })

  it('a free banner counts its view', async () => {
    tables.User[0].planTier = 'free'
    const results = await visit('https://shop.example/', click('#cookie-accept-btn'))
    expect(results.map((r) => r.body)).toEqual([{ success: true }])
    expect(rpcs.map((r) => r.fn)).toEqual(['increment_free_view'])
  })

  describe('with the new pricing on', () => {
    beforeEach(() => { vi.stubEnv('NEW_PRICING_FROM', '2026-01-01') })
    afterEach(() => { vi.unstubAllEnvs() })

    it.each(['free', 'starter'])('a %s banner counts one view and one choice in the daily totals, and nothing else', async (planTier) => {
      tables.User[0].planTier = planTier
      await visit('https://shop.example/', click('#cookie-accept-btn'))
      expect(rpcs.map((r) => [r.fn, r.args.p_event_type, r.args.p_weight])).toEqual([
        ['record_banner_stat', 'impression', 1], ['record_banner_stat', 'accept', 1],
      ])
    })

    it.each(['pro_annual', 'business', 'pro_lifetime'])('a %s banner saves both once, in one call', async (planTier) => {
      tables.User[0].planTier = planTier
      await visit('https://shop.example/', click('#cookie-accept-btn'))
      expect(rpcs.map((r) => [r.fn, r.args.p_events.map((e: any) => e.type)])).toEqual([
        ['record_banner_events', ['impression', 'accept']],
      ])
    })
  })
})

describe('what older copies of the script send', () => {
  const record = {
    userId: USER, bannerId: BANNER, consentId: '33333333-3333-4333-8333-333333333333', hashedCookieId: 'ab'.repeat(32),
    decision: 'custom', categories: { analytics: true, marketing: false, functionality: true }, country: 'CA', pagePath: '/a',
  }
  const url = 'https://www.cookie-banner.ca/api/v1/'

  // March to December 2026: the script sent the country itself, also as "unknown".
  it.each(['CA', 'unknown', '', undefined])('a record with country %s', async (country) => {
    expect((await deliver(url + 'consent-log', JSON.stringify({ ...record, country }))).body).toEqual({ success: true })
    expect(saved).toHaveLength(1)
  })

  it('events with a country and without a weight, and five queued impressions', async () => {
    const event = { type: 'impression', source: 'google', device: 'mobile', country: 'CA', pagePath: '/a', gpc: false }
    const body = { userId: USER, bannerId: BANNER, events: Array(5).fill(event) }
    expect((await deliver(url + 'track', JSON.stringify(body))).body).toEqual({ success: true })
    expect(rpcs).toHaveLength(1)
    expect(rpcs[0].args.p_events).toHaveLength(5)
  })

  it('ten Accessibility Menu events in one request', async () => {
    const body = { userId: USER, bannerId: BANNER, events: Array(10).fill({ type: 'a11y_toggle' }) }
    expect((await deliver(url + 'track', JSON.stringify(body))).body).toEqual({ success: true })
    expect(rpcs).toHaveLength(10)
  })
})
