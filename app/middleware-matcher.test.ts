import { describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { config, middleware } from '../middleware'

// Next compiles each matcher string into an anchored regex. Our matcher has no
// named params, so anchoring it directly mirrors what Next does at the edge.
const matchers = config.matcher.map((m: string) => new RegExp(`^${m}$`))
const runsMiddleware = (path: string) => matchers.some((re) => re.test(path))

describe('middleware matcher', () => {
  it.each([
    '/api/v1/banner.js',
    '/api/v1/a11y.js',
    '/api/v1/track',
    '/api/v1/consent-log',
    '/api/v1/config/0b7f2c1e-1111-4222-8333-444455556666',
  ])('skips high-volume public banner endpoint %s', (path) => {
    expect(runsMiddleware(path)).toBe(false)
  })

  it.each([
    '/',
    '/blog/some-post',
    '/dashboard',
    '/api/banners',
    '/api/v1/consumer/consent',
    '/api/v1/developer/banners',
    '/api/v1/trackers', // only the exact endpoints are skipped
  ])('still runs on %s', (path) => {
    expect(runsMiddleware(path)).toBe(true)
  })

  it('still skips static assets', () => {
    expect(runsMiddleware('/_next/static/chunk.js')).toBe(false)
    expect(runsMiddleware('/logo.svg')).toBe(false)
  })
})

it.each([
  ['/dashboard/usage?add=1', '/dashboard/usage?add=1'], // the button in our emails
  ['/dashboard/usage', '/dashboard/usage'],
  ['/dashboard/settings?tab=billing', '/dashboard/settings'],
])('signed out, %s comes back to %s after signing in', (path, back) => {
  const to = new URL(middleware(new NextRequest(`https://www.cookie-banner.ca${path}`)).headers.get('location')!)
  expect([to.pathname, to.searchParams.get('callbackUrl')]).toEqual(['/auth/signin', back])
})
