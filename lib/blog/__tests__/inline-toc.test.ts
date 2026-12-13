import { describe, expect, it } from 'vitest'
import { getPostBySlug } from '@/lib/blog/blog'

describe('blog post body', () => {
  it('drops the in-article table of contents but keeps the sections', async () => {
    const post = await getPostBySlug('what-is-a-cookie-banner')
    expect(post).not.toBeNull()
    expect(post!.content).not.toMatch(/>Table of Contents</i)
    expect(post!.content).not.toContain('href="#cookie-banner-in-plain-terms"')
    expect(post!.content).toContain('id="cookie-banner-in-plain-terms"')
  })

  it('returns the h2/h3 headings so the contents links render on the server', async () => {
    const post = await getPostBySlug('what-is-a-cookie-banner')
    const ids = post!.headings.map((h) => h.id)
    expect(ids).toContain('cookie-banner-in-plain-terms')
    expect(ids).not.toContain('table-of-contents')
    expect(post!.headings.every((h) => h.level === 2 || h.level === 3)).toBe(true)
  })

  it('renders markdown tables as tables, wrapped so wide ones scroll', async () => {
    const post = await getPostBySlug('ccpa-cpra-cookie-compliance-guide')
    const tables = (post!.content.match(/<table>/g) || []).length
    const wrapped = (post!.content.match(/<div class="table-scroll"><table>/g) || []).length
    expect(tables).toBeGreaterThan(0)
    expect(wrapped).toBe(tables)
    expect(post!.content).not.toMatch(/<p>\|/)
  })

  it('gives repeated headings their own ids', async () => {
    const { getAllPostSlugs } = await import('@/lib/blog/blog')
    for (const slug of getAllPostSlugs()) {
      const post = await getPostBySlug(slug)
      const ids = (post!.content.match(/ id="([^"]+)"/g) || []).map((m) => m.slice(5, -1))
      expect(new Set(ids).size, slug).toBe(ids.length)
      expect(post!.content.split('<table').length, slug).toBe(post!.content.split('class="table-scroll"').length)
    }
  })
})
