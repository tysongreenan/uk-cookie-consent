import { describe, expect, it } from 'vitest'
import { config } from '../middleware'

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
