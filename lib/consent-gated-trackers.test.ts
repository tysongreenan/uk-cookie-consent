// @vitest-environment jsdom
/** No tracker on our own site is contacted before the visitor accepts. */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { createElement, act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const posthog = vi.hoisted(() => ({
  loaded: 0,
  init: vi.fn(),
  opt_in_capturing: vi.fn(),
  opt_out_capturing: vi.fn(),
  has_opted_in_capturing: () => true,
  set_config: vi.fn(),
  capture: vi.fn(),
  identify: vi.fn(),
  reset: vi.fn(),
  get_distinct_id: () => 'anon',
}))
vi.mock('posthog-js', () => {
  posthog.loaded++
  return { default: posthog }
})
vi.mock('next-auth/react', () => ({ useSession: () => ({ data: null }) }))
vi.mock('next/navigation', () => ({ usePathname: () => '/', useSearchParams: () => new URLSearchParams() }))

let root: Root
let analytics: typeof import('@/lib/analytics')

const choose = (choice: object | null) => {
  document.cookie = choice
    ? `cookie_consent=${encodeURIComponent(JSON.stringify(choice))}; path=/`
    : 'cookie_consent=; Max-Age=0; path=/'
}
const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 20)))
/** What banner.js does when a choice is saved. */
const answer = async (choice: object) => {
  choose(choice)
  window.dispatchEvent(new CustomEvent('cookie-consent-update', { detail: choice }))
  await settle()
}
const visit = async () => {
  const { ConsentedAnalytics } = await import('@/components/providers/consented-analytics')
  analytics = await import('@/lib/analytics')
  root = createRoot(document.createElement('div'))
  await act(async () => root.render(createElement(ConsentedAnalytics)))
  await settle()
}
const googleScripts = () => document.querySelectorAll('script[src*="googletagmanager"]')

describe('trackers wait for consent', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_KEY', 'phc_made_up')
    window.dataLayer = []
    window.gtag = (...args) => void window.dataLayer!.push(args)
  })
  afterEach(() => {
    act(() => root.unmount())
    choose(null)
    googleScripts().forEach((script) => script.remove())
    vi.unstubAllEnvs()
    vi.clearAllMocks()
  })

  it.each([
    ['no choice yet', null],
    ['a declined choice', { essential: true, analytics: false, marketing: false }],
    ['marketing without statistics', { analytics: false, marketing: true }],
    ['a yes the banner is about to ask again about', { analytics: true, gpc_auto: true }],
  ])('asks nothing of PostHog or Google with %s', async (_, choice) => {
    choose(choice)
    await visit()
    analytics.captureEvent('install_snippet_copied')
    analytics.captureException(new Error('x'))
    analytics.resetPostHogIdentity()
    analytics.identifyUser('user-1')
    await settle()
    expect(posthog.init).not.toHaveBeenCalled()
    expect(posthog.capture).not.toHaveBeenCalled()
    expect(googleScripts()).toHaveLength(0)
  })

  it('does not count a region where the banner assumes consent', async () => {
    await visit()
    window.dispatchEvent(new CustomEvent('cookie-consent-update', { detail: { analytics: true } }))
    await settle()
    expect(posthog.init).not.toHaveBeenCalled()
    expect(googleScripts()).toHaveLength(0)
  })

  it('starts both on a saved yes, from the first page', async () => {
    choose({ analytics: true })
    await visit()
    expect(posthog.init).toHaveBeenCalledOnce()
    expect(posthog.capture).toHaveBeenCalledWith('$pageview', expect.anything())
    expect(googleScripts()).toHaveLength(1)
  })

  it('starts both on accept, keeps what happened meanwhile, and stops on withdrawal', async () => {
    await visit()
    await answer({ analytics: true })
    expect(posthog.init).toHaveBeenCalledOnce()
    expect(googleScripts()).toHaveLength(1)
    analytics.captureEvent('install_snippet_copied')
    expect(posthog.capture).toHaveBeenCalledWith('install_snippet_copied', undefined, undefined)

    await answer({ analytics: false })
    expect(posthog.opt_out_capturing).toHaveBeenCalled()
    expect((window as any)['ga-disable-G-QM1L8P6TT5']).toBe(true)
    posthog.capture.mockClear()
    analytics.captureEvent('install_snippet_copied')
    expect(posthog.capture).not.toHaveBeenCalled()
  })

  it('sends an event made while PostHog was still downloading', async () => {
    choose({ analytics: true })
    analytics = await import('@/lib/analytics')
    analytics.captureEvent('early')
    root = createRoot(document.createElement('div'))
    await settle()
    expect(posthog.capture).toHaveBeenCalledWith('early', undefined, undefined)
  })
})

/** The test above covers the gate. This one stops a tracker being added around it. */
describe('no tracker outside the consent gate', () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name)
      if (statSync(path).isDirectory()) return files(path)
      return /\.tsx?$/.test(name) && !name.includes('.test.') ? [path] : []
    })
  const source = ['app', 'components', 'lib'].flatMap(files).concat('instrumentation-client.ts').filter((f) => {
    try {
      return statSync(f).isFile()
    } catch {
      return false
    }
  })

  it('imports posthog-js for types only, except inside startPostHog', () => {
    const loaders = source.filter((f) => /^import (?!type ).*from ['"]posthog-js|require\(['"]posthog-js|import\(['"]posthog-js/m.test(readFileSync(f, 'utf8')))
    expect(loaders).toEqual(['lib/analytics.ts'])
    expect(readFileSync('lib/analytics.ts', 'utf8')).not.toMatch(/^import (?!type ).*posthog-js/m)
  })

  it('has no Google address in the root layout, where it would load for everyone', () => {
    const layout = readFileSync('app/layout.tsx', 'utf8')
    expect(layout).not.toMatch(/https:\/\/[\w.-]*(google|gstatic|doubleclick)/i)
  })

  it('has no Google Fonts stylesheet in the banner preview, which the home page shows', () => {
    expect(readFileSync('components/banner/banner-preview.tsx', 'utf8')).not.toContain('fonts.googleapis.com')
  })
})
