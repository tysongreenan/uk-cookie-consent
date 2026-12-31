// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const init = vi.hoisted(() => vi.fn())
vi.mock('posthog-js', () => ({
  default: { init, opt_in_capturing: vi.fn(), set_config: vi.fn(), capture: vi.fn(), has_opted_in_capturing: () => true },
}))

import { HIDE_RESET_LINK, forgetResetLink } from './reset-link'

// A fresh copy of the module stands for a new page load.
const mount = async () => {
  vi.resetModules()
  const { startPostHog } = await import('@/lib/analytics')
  startPostHog()
  await new Promise((done) => setTimeout(done, 20))
}

const open = async (address: string) => {
  delete window.__resetLink
  window.history.replaceState(null, '', address)
  new Function(HIDE_RESET_LINK)()
  await mount()
}

describe('PostHog and password reset links', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_KEY', 'phc_made_up')
    document.cookie = `cookie_consent=${encodeURIComponent('{"analytics":true}')}; path=/`
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    init.mockClear()
  })

  it('stays off on a page opened from a reset link, and starts after a refresh', async () => {
    await open('/auth/reset-password?token=abc123&email=sam%40example.test')
    expect(init).not.toHaveBeenCalled()
    forgetResetLink()
    await mount()
    expect(init).not.toHaveBeenCalled()
    await open(window.location.pathname)
    expect(init).toHaveBeenCalledOnce()
  })

  it('starts on every other page', async () => {
    await open('/auth/signin?callbackUrl=%2Fdashboard')
    expect(init).toHaveBeenCalledOnce()
  })
})
