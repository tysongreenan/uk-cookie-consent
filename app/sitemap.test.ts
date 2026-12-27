import { afterEach, describe, expect, it, vi } from 'vitest'
import sitemap from './sitemap'

describe('sitemap lastmod', () => {
  afterEach(() => vi.useRealTimers())

  // A lastmod that is just "when the site was built" changes on every deploy.
  // Google then ignores the dates, so every entry must be a real edit date.
  it('never uses the build time as a page date', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2031-06-01T12:00:00Z'))
    const stale = sitemap().filter(
      (e) => e.lastModified && new Date(e.lastModified as Date).getFullYear() >= 2031,
    )
    expect(stale.map((e) => e.url)).toEqual([])
  })

  // Hand-coded pages have no reliable edit date. A guessed or stale one is worse
  // than none, so only blog and help entries (dated in their frontmatter) carry it.
  it('leaves lastmod off pages whose date is not in their content', () => {
    const dated = sitemap()
      .filter((e) => e.lastModified !== undefined)
      .map((e) => new URL(e.url).pathname)
      .filter((path) => !(path === '/blog' || path.startsWith('/blog/') || path.startsWith('/help/')))
    expect(dated).toEqual([])
  })

  it('only emits valid dates that are not in the future', () => {
    const now = Date.now()
    for (const e of sitemap()) {
      if (e.lastModified === undefined) continue
      const t = new Date(e.lastModified as Date).getTime()
      expect(Number.isNaN(t), e.url).toBe(false)
      expect(t, e.url).toBeLessThanOrEqual(now)
    }
  })
})
