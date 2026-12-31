/**
 * @vitest-environment jsdom
 */
import { expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const JSDOM = (globalThis as any).jsdom.constructor

// The page copy says how big the banner is. This builds the one a new account gets and weighs it.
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

import { execFileSync } from 'child_process'
import { readFileSync } from 'fs'
import { gzipSync } from 'zlib'
import ts from 'typescript'
import { BANNER_KB } from '@/lib/banner-size'

it('a new default banner is the size the pages say', async () => {
  const src = readFileSync('app/dashboard/builder/page.tsx', 'utf8')
  const from = src.indexOf('const defaultConfig: BannerConfig = {')
  const block = src.slice(from, src.indexOf('\n}\n', from) + 2)
  const config = new Function('CURRENT_BANNER_VERSION', ts.transpile(block) + '; return defaultConfig')(2)
  setDb({ data: { currentTeamId: null, planTier: 'free', featureFreezeDate: null } })
  rows.SimpleBanners[BANNER_ID].data!.config = config
  const body = await (await get()).text()
  expect(Math.abs(gzipSync(body).length / 1000 - BANNER_KB)).toBeLessThan(2)
}, 30_000)

it('no page types the size by hand, in one piece or split across elements', () => {
  const files = execFileSync('git', ['ls-files', 'app', 'components', 'lib', 'content'], { encoding: 'utf8' })
    .split('\n').filter((file) => /\.(tsx?|md)$/.test(file) && !/\.test\./.test(file))
  const wrong = files.flatMap((file) => {
    // Without the tags, "28<span>KB</span>" reads as 28KB.
    const text = readFileSync(file, 'utf8').replace(/<[^<>]*>|\{' '\}/g, '')
    // Code takes the number from BANNER_KB. Markdown can't, so it has to say the same one.
    const typed = file.endsWith('.md')
      ? Array.from(text.matchAll(/\b(\d{2,})\s*KB gzipped/gi)).filter(([, kb]) => Number(kb) !== BANNER_KB)
      : Array.from(text.matchAll(new RegExp(`(?<![~\\d-])\\b(28|${BANNER_KB})\\s*KB\\b`, 'gi')))
    return typed.map(([found]) => `${file}: ${found}`)
  })
  expect(wrong).toEqual([])
})
