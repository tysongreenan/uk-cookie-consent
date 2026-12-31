import { describe, expect, it } from 'vitest'
import { safeReturnPath } from './safe-return-path'
import { resolveSignupCallbackUrl } from './signup-form'

const SITE = 'https://www.cookie-banner.ca'

describe('safeReturnPath', () => {
  it.each([
    '/dashboard',
    '/dashboard/builder?id=abc&tab=code#install',
    '/upgrade?plan=pro_annual&checkout=1',
    '/upgrade?billing=annual&checkout=1',
    '/invite/abc123',
    '/tools/privacy-policy',
    '/dashboard/builder?url=https%3A%2F%2Fexample.com',
  ])('keeps %s', (path) => {
    expect(safeReturnPath(path, '/fallback')).toBe(path)
  })

  it.each([
    null,
    undefined,
    '',
    'dashboard',
    'https://example.com/x',
    `${SITE}/dashboard`,
    'javascript:alert(1)',
    ' /dashboard',
    '//example.com',
    '/\\example.com',
    '\\/example.com',
    '\\\\example.com',
    '/\t/example.com',
    '/\n/example.com',
    '/\r\\example.com',
    '/.//example.com',
    '/..//example.com',
    '/%2e//example.com',
    '/a/..//example.com',
    '%2F%2Fexample.com',
    '//',
  ])('rejects %j', (raw) => {
    expect(safeReturnPath(raw, '/fallback')).toBe('/fallback')
  })

  it.each(['/%5Cexample.com', '/%2F%2Fexample.com', '/%09/example.com'])(
    'leaves %s as a path on this site',
    (raw) => {
      expect(new URL(safeReturnPath(raw, '/fallback'), SITE).origin).toBe(SITE)
    },
  )
})

describe('resolveSignupCallbackUrl', () => {
  it('falls back for a value a browser would read as another host', () => {
    expect(resolveSignupCallbackUrl('/\\example.com')).toBe('/dashboard/builder')
  })
})
