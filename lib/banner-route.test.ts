/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const JSDOM = (globalThis as any).jsdom.constructor

// The banner.js route, against a fake database. Rows are keyed by table, then by the id the route
// looks up; a row can be { error } to make that lookup fail.
const BANNER_ID = '11111111-1111-4111-8111-111111111111'
let rows: Record<string, Record<string, { data?: any; error?: any }>> = {}
let reads: string[] = []

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => ({
      select: () => ({
        eq: (_col: string, id: string) => ({
          // A fresh copy each time, like a real read: the route changes the config it gets.
          single: async () => {
            reads.push(table)
            return structuredClone(rows[table]?.[id]) ?? { data: null, error: { code: 'PGRST116', message: 'no rows' } }
          },
        }),
      }),
    }),
  }),
}))
vi.mock('@/lib/memory-rate-limit', () => ({
  MemoryRateLimit: class { async check() { return { allowed: true, remaining: 99, resetTime: Date.now() + 60000 } } },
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

function setDb(user: { data?: any; error?: any }, extra: typeof rows = {}, banner: { geoRules?: unknown; isActive?: boolean } = {}) {
  reads = []
  rows = {
    SimpleBanners: { [BANNER_ID]: { data: { id: BANNER_ID, name: 'Test', config: { ...config, geoRules: banner.geoRules }, isActive: banner.isActive ?? true, userId: 'owner' } } },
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
const freeOwner = { data: { currentTeamId: null, planTier: 'free', featureFreezeDate: null } }
const seconds = (header: string | null, name: string) => Number(header?.match(new RegExp(`(?:^|[ ,])${name}=(\\d+)`))?.[1])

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
})

describe('banner.js at the CDN', () => {
  beforeEach(() => setDb(paidOwner))

  // The CDN sends its copy's real age and browsers count it against max-age. Once a copy is older
  // than that, every page view is a request again, and we pay for each one.
  it('is kept at most half as long as in the browser', async () => {
    const res = await get()
    const edge = seconds(res.headers.get('Vercel-CDN-Cache-Control'), 's-maxage')
    expect(edge).toBeGreaterThan(0)
    expect(edge).toBeLessThanOrEqual(seconds(res.headers.get('Cache-Control'), 'max-age') / 2)
  })

  it('stays available for a day when the server is slow or failing', async () => {
    const cdn = (await get()).headers.get('Vercel-CDN-Cache-Control')
    expect(seconds(cdn, 'stale-while-revalidate')).toBe(86400)
    expect(seconds(cdn, 'stale-if-error')).toBe(86400)
  })

  it('keeps the "banner is disabled" answer only briefly', async () => {
    setDb(paidOwner, {}, { isActive: false })
    const res = await get()
    expect(await res.text()).toContain('currently disabled')
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=60')
    expect(res.headers.get('Vercel-CDN-Cache-Control')).toBe('public, s-maxage=300, stale-while-revalidate=60')
  })

  it('answers 503 and stores nothing when the database fails, so the CDN keeps the working script', async () => {
    rows.SimpleBanners[BANNER_ID] = { error: boom }
    const res = await get()
    expect(res.status).toBe(503)
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect(res.headers.get('Vercel-CDN-Cache-Control')).toBeNull()
  })

  it('answers 404 for a banner that does not exist', async () => {
    rows.SimpleBanners = {}
    const res = await get()
    expect(res.status).toBe(404)
    expect(res.headers.get('Vercel-CDN-Cache-Control')).toBe('public, s-maxage=60')
  })

  it('reads the banner once', async () => {
    await get()
    expect(reads).toEqual(['SimpleBanners', 'User'])
  })
})

describe('banner.js ETag', () => {
  beforeEach(() => setDb(paidOwner))

  it('is the same for two identical builds', async () => {
    const [a, b] = [await get(), await get()]
    expect(await a.text()).toBe(await b.text())
    expect(a.headers.get('ETag')).toMatch(/^"[0-9a-f]{20}"$/)
    expect(a.headers.get('ETag')).toBe(b.headers.get('ETag'))
  })

  // Nothing on the banner changes on an upgrade. With an ETag made from its edit date, the CDN told
  // returning browsers "not changed" and they kept the script with "Powered by".
  it('changes when the owner upgrades', async () => {
    setDb(freeOwner)
    const free = (await get()).headers.get('ETag')
    setDb(paidOwner)
    expect((await get()).headers.get('ETag')).not.toBe(free)
  })

  it('never gets a bare 304 from us, which would leave the CDN nothing to store', async () => {
    const etag = (await get()).headers.get('ETag')!
    const res = await get({ 'if-none-match': etag })
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('cookie-consent-banner')
  })
})

describe('banner.js Vary', () => {
  const COUNTRY = 'x-vercel-ip-country'
  const REGION = 'x-vercel-ip-country-region'
  const strict = { requiresOptIn: true, showRejectButton: true, dismissOnScroll: false }
  const implied = { requiresOptIn: false, impliedConsent: true, showRejectButton: true, dismissOnScroll: false }
  const rule = (country: string, region: string | undefined, overrides: object, enabled = true) =>
    ({ id: `${country}-${region}`, name: 'Rule', country, region, enabled, overrides })

  // The rule shapes customers' banners use (checked 2026-12-27), plus the simplest ones.
  const shapes: [string, object[] | undefined, string[]][] = [
    ['no rules', undefined, []],
    ['a rule that is switched off', [rule('CA', 'QC', strict, false)], []],
    ['a country rule', [rule('CA', undefined, { ...strict, language: 'fr' })], [COUNTRY]],
    ['a country rule next to a switched-off region rule', [rule('CA', undefined, strict), rule('CA', 'QC', strict, false)], [COUNTRY]],
    ['a region rule', [rule('CA', 'QC', { ...strict, language: 'fr' })], [COUNTRY, REGION]],
    ['implied consent for a country', [rule('US', undefined, implied)], [COUNTRY, REGION]],
    ['strict Canada and Quebec, implied US', [rule('CA', undefined, strict), rule('CA', 'QC', { ...strict, language: 'fr' }), rule('US', undefined, implied)], [COUNTRY, REGION]],
    ['implied Canada and US, strict Quebec', [rule('CA', undefined, implied), rule('CA', 'QC', { ...strict, language: 'fr' }), rule('US', undefined, implied)], [COUNTRY, REGION]],
  ]
  const visitors: Record<string, string>[] = [['CA', 'ON'], ['CA', 'QC'], ['CA', ''], ['US', 'NY'], ['US', 'CA'], ['US', ''], ['FR', 'IDF'], ['FR', ''], ['', '']]
    .flatMap(([country, region]) => ['', '1'].map((gpc) =>
      Object.fromEntries([[COUNTRY, country], [REGION, region], ['sec-gpc', gpc]].filter(([, value]) => value))))

  /** Groups visitors the way the CDN does, and returns the scripts each group would share. */
  async function scriptsPerCopy() {
    const copies = new Map<string, Set<string>>()
    for (const headers of visitors) {
      const res = await get(headers)
      const key = res.headers.get('Vary')!.split(', ').map((h) => headers[h] ?? '').join('|')
      copies.set(key, (copies.get(key) ?? new Set()).add(await res.text()))
    }
    return Array.from(copies.values())
  }

  it.each(shapes)('%s', async (_name, geoRules, geoHeaders) => {
    setDb(paidOwner, {}, { geoRules })
    expect((await get()).headers.get('Vary')).toBe(['sec-gpc', ...geoHeaders].join(', '))

    const copies = await scriptsPerCopy()
    // Everybody who shares a stored copy must have been sent the same script anyway.
    expect(copies.map((scripts) => scripts.size)).toEqual(copies.map(() => 1))
    // Two scripts (with and without GPC) unless a rule is on, so the check above can fail.
    const different = new Set(copies.flatMap((scripts) => Array.from(scripts))).size
    if (geoHeaders.length) expect(different).toBeGreaterThan(2)
    else expect(different).toBe(2)
  })

  // Rules don't run on the free plan. Vary still follows them, so an upgrade doesn't change it
  // while old copies are stored.
  it('follows the saved rules on the free plan, where they are not applied', async () => {
    setDb(freeOwner, {}, { geoRules: [rule('CA', 'QC', { ...strict, language: 'fr' })] })
    expect((await get()).headers.get('Vary')).toBe(['sec-gpc', COUNTRY, REGION].join(', '))
    const copies = await scriptsPerCopy()
    expect(new Set(copies.flatMap((scripts) => Array.from(scripts))).size).toBe(2)
  })
})

describe('banner.js with broken geo rules in the database', () => {
  it.each([
    ['not a list', {}],
    ['an empty entry', [null]],
    ['a rule without overrides', [{ id: '1', name: 'Quebec', country: 'CA', region: 'QC', enabled: true, overrides: null }]],
  ])('still serves the banner: %s', async (_name, geoRules) => {
    setDb(paidOwner, {}, { geoRules })
    const res = await get({ 'x-vercel-ip-country': 'CA', 'x-vercel-ip-country-region': 'QC' })
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('cookie-consent-banner')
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

describe('banner.js for a free banner whose views are used up', () => {
  let stopsAt: string | null
  // The period row is asked for with a chain the other tests don't need.
  const withStop = (client: any) => ({
    from: (table: string) => {
      if (table !== 'view_periods') return client.from(table)
      const q: any = new Proxy({}, { get: (_, name) => (name === 'maybeSingle' ? async () => ({ data: { stops_at: stopsAt }, error: null }) : () => q) })
      return q
    },
  })
  beforeEach(async () => {
    vi.stubEnv('NEW_PRICING_FROM', '2026-01-01')
    stopsAt = '2026-01-02T00:00:00Z'
    const supabaseJs = await import('@supabase/supabase-js')
    const original = supabaseJs.createClient('', '')
    vi.spyOn(supabaseJs, 'createClient').mockImplementation((() => withStop(original)) as any)
    setDb(freeOwner)
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('sends a short script that is easy to clear, not the banner', async () => {
    const res = await get()
    const script = await res.text()
    expect(script).toContain('Visitors are not being asked for consent')
    expect(script).not.toContain('cookie-consent-banner')
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=600')
    expect(seconds(res.headers.get('Vercel-CDN-Cache-Control'), 's-maxage')).toBeLessThanOrEqual(300)
    expect(res.headers.get('Vercel-Cache-Tag')).toBe(`banner-${BANNER_ID}`)
  })

  it.each([
    ['the owner pays', () => setDb(paidOwner)],
    ['the owner is on Starter', () => setDb({ data: { currentTeamId: null, planTier: 'starter' } })],
    ['the plan lookup fails', () => setDb({ error: boom })],
    ['the 7 days are not over', () => { stopsAt = '2999-01-01T00:00:00Z' }],
    ['the switch is off', () => vi.stubEnv('NEW_PRICING_FROM', '')],
  ])('sends the banner when %s', async (_, arrange) => {
    arrange()
    expect(await (await get()).text()).toContain('cookie-consent-banner')
  })

  it('Starter: no "Powered by" and no statistics or geo rules, but its views are counted', async () => {
    setDb({ data: { currentTeamId: null, planTier: 'starter' } })
    const script = await (await get()).text()
    expect(script).not.toMatch(/Powered by/i)
    expect(script).toContain('_cbAnalyticsUserId = ""')
    expect(script).toContain('_cbCountFreeView(choice)')
    expect(script).not.toContain('_cbSendConsentLog(decision')
  })
})
