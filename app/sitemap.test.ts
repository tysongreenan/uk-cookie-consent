import { afterEach, describe, expect, it, vi } from 'vitest'
import sitemap from './sitemap'

describe('sitemap lastmod', () => {
  afterEach(() => vi.useRealTimers())

  // A lastmod that is just "when the site was built" changes on every deploy.
  // Google then ignores the dates, so every entry must be a real edit date.
  it('never uses the build time as a page date', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2031-06-01T12:00:00Z'))
    const stale = sitemap().filter((e) => new Date(e.lastModified as Date).getFullYear() >= 2031)
    expect(stale.map((e) => e.url)).toEqual([])
  })
})
