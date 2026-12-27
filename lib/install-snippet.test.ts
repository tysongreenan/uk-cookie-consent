import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  hasInstallSnippetCopied,
  hostedInstallSnippet,
  isInstallPending,
  markInstallHelpShown,
  markInstallPending,
  markInstallSnippetCopied,
  recordHostedSnippetCopy,
  subscribeInstallState,
} from './install-snippet'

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

describe('hostedInstallSnippet', () => {
  it('returns a one-line async script tag for paid/no-branding installs', () => {
    const snippet = hostedInstallSnippet('banner-123')
    expect(snippet).toContain('/api/v1/banner.js?id=banner-123')
    expect(snippet.startsWith('<script src="')).toBe(true)
    expect(snippet.endsWith('async></script>')).toBe(true)
    expect(snippet).not.toContain('<noscript>')
  })

  it('adds the noscript attribution line when branding is shown', () => {
    const snippet = hostedInstallSnippet('banner-123', { showBranding: true })
    expect(snippet).toContain('async></script>')
    expect(snippet).toContain('<noscript>')
    expect(snippet).toContain('https://www.cookie-banner.ca/?ref=banner')
  })
})

describe('recordHostedSnippetCopy', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { sessionStorage: createMemoryStorage() })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps first copy on the existing toast path', () => {
    const first = recordHostedSnippetCopy()
    expect(first).toEqual({
      copyCount: 1,
      shouldShowInstallHelp: false,
    })
  })

  it('asks for install help on the second copy in the same session', () => {
    recordHostedSnippetCopy()
    const second = recordHostedSnippetCopy()
    expect(second).toEqual({
      copyCount: 2,
      shouldShowInstallHelp: true,
    })
  })

  it('keeps asking for the same help on a third copy', () => {
    recordHostedSnippetCopy()
    recordHostedSnippetCopy()
    const third = recordHostedSnippetCopy()
    expect(third).toEqual({
      copyCount: 3,
      shouldShowInstallHelp: true,
    })
  })

  it('tracks install_help_shown only the first time help is shown', () => {
    expect(markInstallHelpShown()).toBe(true)
    expect(markInstallHelpShown()).toBe(false)
  })
})

describe('a banner that was made here and not copied yet', () => {
  beforeEach(() => {
    vi.stubGlobal('window', new EventTarget())
    vi.stubGlobal('localStorage', createMemoryStorage())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('says nothing about a banner it has no record of', () => {
    expect(isInstallPending('older')).toBe(false)
    expect(hasInstallSnippetCopied('older')).toBe(false)
  })

  it('is waiting to be installed until the code is copied, and never goes back', () => {
    markInstallPending('b-1')
    expect(isInstallPending('b-1')).toBe(true)
    expect(hasInstallSnippetCopied('b-1')).toBe(false)

    markInstallSnippetCopied('b-1')
    markInstallPending('b-1')
    expect(isInstallPending('b-1')).toBe(false)
    expect(hasInstallSnippetCopied('b-1')).toBe(true)
  })

  it('tells the page about a copy made here or in another tab, until it stops listening', () => {
    const listener = vi.fn()
    const stop = subscribeInstallState(listener)
    markInstallPending('b-1')
    markInstallSnippetCopied('b-1')
    expect(listener).toHaveBeenCalledTimes(2)
    window.dispatchEvent(new Event('storage'))
    expect(listener).toHaveBeenCalledTimes(3)

    stop()
    markInstallSnippetCopied('b-2')
    window.dispatchEvent(new Event('storage'))
    expect(listener).toHaveBeenCalledTimes(3)
  })
})
