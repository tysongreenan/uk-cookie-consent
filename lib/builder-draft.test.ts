import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearPendingBannerConfig,
  postPayBuilderHref,
  readPendingBannerConfig,
  savePendingBanner,
  writePendingBannerConfig,
} from './builder-draft'
import { isInstallPending } from './install-snippet'
import type { BannerConfig } from '@/types'

function createMemoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    setItem: (key: string, value: string) => {
      map.set(key, String(value))
    },
    removeItem: (key: string) => {
      map.delete(key)
    },
    key: (index: number) => Array.from(map.keys())[index] ?? null,
  }
}

describe('pending banner draft', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { localStorage: createMemoryStorage() })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('round-trips unsaved builder state', () => {
    const draft = { name: 'Espace Ergo' } as BannerConfig
    writePendingBannerConfig(draft)
    expect(readPendingBannerConfig()?.name).toBe('Espace Ergo')
    clearPendingBannerConfig()
    expect(readPendingBannerConfig()).toBeNull()
  })
})

describe('savePendingBanner', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { localStorage: createMemoryStorage() })
    writePendingBannerConfig({ name: 'Espace Ergo', position: 'top' } as BannerConfig)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const answer = (status: number, body: unknown) =>
    vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status }))

  it('saves the design, opens the saved banner and only then clears the draft', async () => {
    const send = answer(200, { success: true, bannerId: 'b-1' })
    await expect(savePendingBanner(send as unknown as typeof fetch)).resolves.toBe('/dashboard/builder?id=b-1')
    const [url, init] = send.mock.calls[0]
    expect(url).toBe('/api/banners/simple')
    expect(JSON.parse(String(init?.body))).toEqual({
      name: 'Espace Ergo',
      config: { name: 'Espace Ergo', position: 'top' },
    })
    expect(readPendingBannerConfig()).toBeNull()
  })

  it('asks for the first saved design to be installed next, and not for a later one', async () => {
    vi.stubGlobal('localStorage', window.localStorage)
    for (const id of ['first', 'second']) {
      writePendingBannerConfig({ name: 'Mine' } as BannerConfig)
      const send = answer(200, { bannerId: id })
      await expect(savePendingBanner(send as unknown as typeof fetch, 'user-1')).resolves.toBe(
        `/dashboard/builder?id=${id}`,
      )
    }
    expect(isInstallPending('first')).toBe(true)
    expect(isInstallPending('second')).toBe(false)
  })

  it("doesn't ask an existing customer who designs one in a browser that has never seen them", async () => {
    vi.stubGlobal('localStorage', window.localStorage)
    const send = answer(200, { bannerId: 'another', isFirstBanner: false })
    await savePendingBanner(send as unknown as typeof fetch, 'customer')
    expect(isInstallPending('another')).toBe(false)
  })

  it.each([
    ['the plan refuses it', answer(403, { error: 'limit', upgradeRequired: true })],
    ['the route is gone', answer(410, { error: 'deprecated' })],
    ['the answer has no banner', answer(200, { success: true })],
    ['there is no connection', vi.fn(async () => Promise.reject(new Error('offline')))],
  ])('keeps the design for the builder when %s', async (_, send) => {
    await expect(savePendingBanner(send as unknown as typeof fetch)).resolves.toBe('/dashboard/builder')
    expect(readPendingBannerConfig()?.name).toBe('Espace Ergo')
  })

  it('drops a draft that cannot be read, and sends nothing', async () => {
    window.localStorage.setItem('pendingBannerConfig', '{oops')
    const send = answer(200, { bannerId: 'b-1' })
    await expect(savePendingBanner(send as unknown as typeof fetch)).resolves.toBe('/dashboard/builder')
    expect(send).not.toHaveBeenCalled()
    expect(window.localStorage.getItem('pendingBannerConfig')).toBeNull()
  })
})

// That route answers 410 to every save. Two pages still used it, and threw the design away.
it('no page saves to the retired /api/banners route', () => {
  const files = ['app', 'components', 'lib'].flatMap((dir) =>
    fs.readdirSync(path.resolve(dir), { recursive: true, encoding: 'utf8' }).map((file) => path.join(dir, file)),
  )
  const old = files.filter((file) => /\.tsx?$/.test(file) && /fetch\w*\(\s*['"`]\/api\/banners['"`?]/.test(fs.readFileSync(file, 'utf8')))
  expect(old).toEqual([])
})

describe('postPayBuilderHref', () => {
  it('lands a just-paid user with no banners in the builder', () => {
    expect(postPayBuilderHref({})).toBe('/dashboard/builder?from=upgrade')
    expect(postPayBuilderHref({ siteUrl: 'https://espaceergo.com/' })).toBe(
      '/dashboard/builder?from=upgrade&url=https%3A%2F%2Fespaceergo.com%2F',
    )
  })

  it('opens the installer when a banner already exists', () => {
    expect(postPayBuilderHref({ existingBannerId: 'banner-1' })).toBe(
      '/dashboard/builder?id=banner-1&tab=code&from=upgrade',
    )
  })
})
