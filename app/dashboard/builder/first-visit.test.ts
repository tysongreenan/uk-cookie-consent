// @vitest-environment jsdom
// The real builder page, with only the network, the session and the address faked.
import { act } from 'react-dom/test-utils'
import { createRoot, type Root } from 'react-dom/client'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const app = vi.hoisted(() => {
  const listeners = new Set<() => void>()
  return {
    session: {} as object,
    captureEvent: vi.fn(),
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    changed: () => listeners.forEach((listener) => listener()),
  }
})

vi.mock('next-auth/react', async () => {
  const { useSyncExternalStore } = await import('react')
  return {
    useSession: () => ({
      data: useSyncExternalStore(app.subscribe, () => app.session),
      status: 'authenticated',
    }),
  }
})

// Like Next: the search params follow history.replaceState, and stay the same object until they change.
vi.mock('next/navigation', async () => {
  const { useMemo, useSyncExternalStore } = await import('react')
  const router = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }
  return {
    usePathname: () => '/dashboard/builder',
    useRouter: () => router,
    useSearchParams: () => {
      const search = useSyncExternalStore(app.subscribe, () => window.location.search)
      return useMemo(() => new URLSearchParams(search), [search])
    },
  }
})

vi.mock('@/lib/analytics', () => ({
  captureEvent: app.captureEvent,
  captureException: vi.fn(),
  getPostHogRequestHeaders: () => ({}),
}))
vi.mock('react-hot-toast', () => {
  const toast = Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() })
  return { toast, default: toast }
})
vi.mock('@/components/banner/banner-preview', () => ({ BannerPreview: () => null }))

import BannerBuilderPage from './page'
import { resetDefaultBannerMintLock } from '@/lib/ensure-default-banner'
import { writePendingBannerConfig } from '@/lib/builder-draft'
import { markInstallPending } from '@/lib/install-snippet'
import { PIPEDA_TEMPLATE } from '@/lib/banner-templates'
import type { BannerConfig } from '@/types'

type Save = { id: string; body: { source?: string; config: BannerConfig } }

let root: Root
let saves: Save[]
let copied: string[]
let banners: Array<{ id: string }>
let answerSave: () => Promise<Response>

const signIn = () => ({ user: { id: 'user-1', email: 'new@example.com', planTier: 'free' } })
const goTo = (address: string) => window.history.replaceState(null, '', address)
const settle = () => act(async () => void (await new Promise((done) => setTimeout(done, 20))))

async function open(address = '/dashboard/builder') {
  goTo(address)
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(createElement(BannerBuilderPage)))
  await settle()
}

const steps = () => Array.from(document.querySelectorAll('[aria-label="Banner builder sections"] [role="tab"]'))
const openStep = () => steps().find((step) => step.getAttribute('aria-selected') === 'true')?.id
const page = () => document.body.textContent ?? ''
const reminder = () => document.querySelector('[aria-labelledby="install-reminder-title"]')
const button = (text: string, within: ParentNode = document) =>
  Array.from(within.querySelectorAll('button')).find((el) => el.textContent?.trim() === text)!

async function click(el: HTMLElement) {
  await act(async () => el.click())
  await settle()
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  resetDefaultBannerMintLock()
  app.session = signIn()
  app.captureEvent.mockClear()
  saves = []
  copied = []
  banners = []
  answerSave = async () => Response.json({ bannerId: 'first-1' })

  const replaceState = History.prototype.replaceState
  vi.spyOn(window.history, 'replaceState').mockImplementation(function (...args) {
    replaceState.apply(window.history, args)
    app.changed()
  })
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const id = url.split('/api/banners/simple/')[1]
    if (init?.method) saves.push({ id: id ?? 'new', body: JSON.parse(String(init.body)) })
    if (init?.method === 'POST') return answerSave()
    if (id) return Response.json({ banner: { id, name: 'Saved', isActive: true, config: { ...design, version: '2.2.0' } } })
    return Response.json({ banners })
  })
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('scrollTo', vi.fn())
  Element.prototype.scrollIntoView = vi.fn()
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: async (text: string) => void copied.push(text) },
  })
})

afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

// The public builder keeps designs in this older format, without the newest settings.
const design = { ...PIPEDA_TEMPLATE, name: 'Mine', text: { ...PIPEDA_TEMPLATE.text, title: 'My title' } }

describe('a new account', () => {
  it('waits for its first banner, then opens on the install step with that banner’s code', async () => {
    let save!: (response: Response) => void
    answerSave = () => new Promise((resolve) => (save = resolve))
    await open()
    expect(page()).toBe('Loading...')

    save(Response.json({ bannerId: 'first-1' }))
    await settle()
    expect(openStep()).toBe('code-tab')
    expect(steps()[0].textContent).toBe('Install snippetNext')
    expect(page()).toContain('Step 1 of 12')
    expect(page()).toContain('banner.js?id=first-1')
    expect(window.location.search).toBe('?id=first-1')
    expect(saves.map((made) => made.body.source)).toEqual(['auto_mint'])
    expect(window.scrollTo).not.toHaveBeenCalled()
  })

  it('does the same with a design made before sign-up, which is upgraded, saved once and not "unsaved"', async () => {
    writePendingBannerConfig(design)
    await open()
    expect(openStep()).toBe('code-tab')
    expect(saves).toHaveLength(1)
    expect(saves[0].body).toMatchObject({ source: 'signup_draft', config: { version: '2.2.0', text: { title: 'My title' } } })
    expect(page()).not.toContain('Banner update available')
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true)
  })

  it('does the same right after paying', async () => {
    writePendingBannerConfig(design)
    await open('/dashboard/builder?from=upgrade')
    expect(openStep()).toBe('code-tab')
    expect(page()).toContain('banner.js?id=first-1')
    expect(saves).toHaveLength(1)
    expect(window.scrollTo).not.toHaveBeenCalled()
  })

  it('still opens the step in the address', async () => {
    await open('/dashboard/builder?tab=brand')
    expect(openStep()).toBe('brand-tab')
    expect(reminder()).not.toBeNull()
  })

  it('is reminded on every other step until the code is copied, and the list stays put', async () => {
    await open()
    expect(reminder()).toBeNull()
    await click(steps()[2] as HTMLElement)
    expect(openStep()).toBe('brand-tab')
    const shown = reminder()!.querySelector('code')!.textContent
    expect(shown).toContain('banner.js?id=first-1')

    await click(button('Copy install snippet', reminder()!))
    expect(copied).toEqual([shown])
    expect(openStep()).toBe('code-tab')
    expect(document.activeElement?.id).toBe('code-tab')
    expect(app.captureEvent.mock.calls).toEqual([
      ['install_snippet_copied', expect.objectContaining({ banner_id: 'first-1', source: 'builder_install_reminder' })],
    ])
    expect(steps()[0].textContent).toBe('Install snippet(done)')

    await click(steps()[2] as HTMLElement)
    expect(reminder()).toBeNull()
  })

  it('lands on the install step when the save is refused, and copying saves it', async () => {
    answerSave = async () => Response.json({ error: 'no' }, { status: 500 })
    await open()
    expect(openStep()).toBe('code-tab')
    expect(page()).toContain('Copy saves this banner')

    answerSave = async () => Response.json({ bannerId: 'second-try' })
    await click(button('Copy install snippet'))
    expect(copied.at(-1)).toContain('banner.js?id=second-try')
    expect(window.location.search).toBe('?id=second-try')
  })

  it('is not told an install step is done when nobody copied that code', async () => {
    answerSave = async () => Response.json({ error: 'no' }, { status: 500 })
    await open()
    expect(steps()[0].textContent).toBe('Install snippetNext')

    // By now the account has another banner, made in another tab.
    answerSave = async () => Response.json({ bannerId: 'second', isFirstBanner: false })
    await click(button('Save Draft'))
    expect(steps()[0].textContent).toBe('Install snippet')
    await click(button('Copy install snippet'))
    expect(steps()[0].textContent).toBe('Install snippet(done)')
  })

  it('gets the usual list for the next banner, even when the page is still open', async () => {
    const ends = () => [steps()[0].textContent, steps().at(-1)?.textContent]
    await open()
    await click(button('Copy install snippet'))
    expect(ends()).toEqual(['Install snippet(done)', 'Analytics'])

    await act(async () => goTo('/dashboard/builder?new=1'))
    expect(ends()).toEqual(['Compliance', 'Install snippet'])
    answerSave = async () => Response.json({ bannerId: 'second', isFirstBanner: false })
    await click(button('Save Draft'))
    expect(window.location.search).toBe('?id=second')
    expect(ends()).toEqual(['Compliance', 'Install snippet'])
  })

  it('is let in after a while when the save hangs, and is not moved when it finishes', async () => {
    vi.useFakeTimers()
    let save!: (response: Response) => void
    answerSave = () => new Promise((resolve) => (save = resolve))
    goTo('/dashboard/builder')
    root = createRoot(document.body.appendChild(document.createElement('div')))
    await act(async () => root.render(createElement(BannerBuilderPage)))
    await act(async () => vi.advanceTimersByTimeAsync(7900))
    expect(page()).toBe('Loading...')
    await act(async () => vi.advanceTimersByTimeAsync(200))
    expect(openStep()).toBe('code-tab')

    vi.useRealTimers()
    await click(steps()[2] as HTMLElement)
    save(Response.json({ bannerId: 'late' }))
    await settle()
    expect(openStep()).toBe('brand-tab')
    expect(reminder()?.textContent).toContain('banner.js?id=late')
  })

  it('leaves the address alone if they went somewhere else while it was saving', async () => {
    let save!: (response: Response) => void
    answerSave = () => new Promise((resolve) => (save = resolve))
    await open()
    goTo('/dashboard')
    save(Response.json({ bannerId: 'first-1' }))
    await settle()
    expect(window.location.pathname + window.location.search).toBe('/dashboard')
  })
})

it('never shuffles the list under somebody, even when the account check comes back very late', async () => {
  vi.useFakeTimers()
  let answerList!: () => void
  const listed = new Promise<void>((resolve) => (answerList = resolve))
  const answer = fetch
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (!init?.method && url.endsWith('/api/banners/simple')) await listed
    return answer(url, init)
  })
  goTo('/dashboard/builder')
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(createElement(BannerBuilderPage)))
  await act(async () => vi.advanceTimersByTimeAsync(8100))
  // Still no word on whether this is a new account, so it opens like it does for a customer.
  expect(openStep()).toBe('compliance-tab')
  const order = steps().map((step) => step.id)

  vi.useRealTimers()
  answerList()
  await settle()
  expect(window.location.search).toBe('?id=first-1')
  expect(openStep()).toBe('compliance-tab')
  expect(steps().map((step) => step.id)).toEqual(order)
  expect(steps().at(-1)?.textContent).toBe('Install snippetNext')
  expect(reminder()).not.toBeNull()
})

describe('an existing customer', () => {
  it('on a new computer gets Compliance, as before, and nothing is made for them', async () => {
    banners = [{ id: 'theirs' }]
    await open()
    expect(openStep()).toBe('compliance-tab')
    expect(steps().at(-1)?.textContent).toBe('Install snippet')
    expect(saves).toEqual([])
  })

  it('saving another banner on a new computer sees no reminder either', async () => {
    answerSave = async () => Response.json({ bannerId: 'another', isFirstBanner: false })
    await open('/dashboard/builder?new=1')
    await click(button('Save Draft'))
    expect(window.location.search).toBe('?id=another')
    expect(openStep()).toBe('code-tab')
    expect(steps().at(-1)?.textContent).toBe('Install snippet')
    await click(document.getElementById('brand-tab')!)
    expect(reminder()).toBeNull()
  })

  it('opening a banner sees no reminder, because we cannot tell whether it is installed', async () => {
    await open('/dashboard/builder?id=theirs')
    expect(openStep()).toBe('compliance-tab')
    expect(reminder()).toBeNull()
  })
})

it('keeps the step they clicked when the session is read again', async () => {
  await open('/dashboard/builder?id=theirs&tab=code')
  expect(openStep()).toBe('code-tab')
  await click(document.getElementById('brand-tab')!)

  // Coming back to the window does this.
  await act(async () => {
    app.session = signIn()
    app.changed()
  })
  await settle()
  expect(openStep()).toBe('brand-tab')
})

it('opens a banner that is still waiting to be installed on its code', async () => {
  markInstallPending('mine')
  await open('/dashboard/builder?id=mine')
  expect(openStep()).toBe('code-tab')
  expect(steps()[0].textContent).toBe('Install snippetNext')
})
