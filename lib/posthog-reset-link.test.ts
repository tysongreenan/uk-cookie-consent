// @vitest-environment jsdom
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react-dom/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const init = vi.hoisted(() => vi.fn())
vi.mock('posthog-js', () => ({ default: { init } }))
vi.mock('posthog-js/react', () => ({ PostHogProvider: () => null }))
vi.mock('next-auth/react', () => ({ useSession: () => ({ data: null }) }))
vi.mock('next/navigation', () => ({ usePathname: () => '/', useSearchParams: () => new URLSearchParams() }))

import { PostHogProvider } from '@/components/providers/posthog-provider'
import { HIDE_RESET_LINK, forgetResetLink } from './reset-link'

const open = (address: string) => {
  delete window.__resetLink
  window.history.replaceState(null, '', address)
  new Function(HIDE_RESET_LINK)()
  mount()
}

const mount = () => {
  const root = createRoot(document.createElement('div'))
  act(() => root.render(createElement(PostHogProvider, null, null)))
  act(() => root.unmount())
}

describe('PostHog and password reset links', () => {
  beforeEach(() => vi.stubEnv('NEXT_PUBLIC_POSTHOG_KEY', 'phc_made_up'))
  afterEach(() => {
    vi.unstubAllEnvs()
    init.mockClear()
  })

  it('stays off on a page opened from a reset link, and starts after a refresh', () => {
    open('/auth/reset-password?token=abc123&email=sam%40example.test')
    expect(init).not.toHaveBeenCalled()
    forgetResetLink()
    mount()
    expect(init).not.toHaveBeenCalled()
    open(window.location.pathname)
    expect(init).toHaveBeenCalledOnce()
  })

  it('starts on every other page', () => {
    open('/auth/signin?callbackUrl=%2Fdashboard')
    expect(init).toHaveBeenCalledOnce()
  })
})
