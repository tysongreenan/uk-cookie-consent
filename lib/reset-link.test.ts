// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HIDE_RESET_LINK, forgetResetLink, readResetLink } from './reset-link'

// Opening a page starts with a clean window; only the tab's storage carries over.
const open = (address: string) => {
  delete window.__resetLink
  window.history.replaceState(null, '', address)
  new Function(HIDE_RESET_LINK)()
}

describe('a password reset link', () => {
  beforeEach(() => sessionStorage.clear())

  it('takes the code and email out of the address and still hands them to the page', () => {
    open('/auth/reset-password?token=abc123&email=sam%2Bone%40example.test')
    expect(window.location.href).not.toMatch(/abc123|example\.test/)
    expect(readResetLink()).toEqual({ token: 'abc123', email: 'sam+one@example.test' })
  })

  it('still works after a refresh, until the password is changed', () => {
    open('/auth/reset-password?token=abc123&email=sam%40example.test')
    open(window.location.pathname)
    expect(readResetLink().token).toBe('abc123')
    forgetResetLink()
    expect(readResetLink()).toEqual({ token: '', email: '' })
  })

  it('hides the code and still works when site storage is blocked', () => {
    const blocked = () => { throw new Error('blocked') }
    vi.stubGlobal('sessionStorage', { getItem: blocked, setItem: blocked, removeItem: blocked, clear: () => {} })
    open('/auth/reset-password?token=abc123&email=sam%40example.test')
    expect(window.location.href).not.toMatch(/abc123|example\.test/)
    expect(readResetLink()).toEqual({ token: 'abc123', email: 'sam@example.test' })
    forgetResetLink()
    expect(readResetLink().token).toBe('')
    vi.unstubAllGlobals()
  })

  it('leaves every other address alone', () => {
    open('/auth/signin?callbackUrl=%2Fdashboard')
    expect(window.location.search).toBe('?callbackUrl=%2Fdashboard')
  })

  it('runs before every other script on the page', () => {
    const layout = readFileSync('app/layout.tsx', 'utf8')
    expect(layout.slice(layout.indexOf('<script')).split('>')[0]).toContain('HIDE_RESET_LINK')
  })
})
