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
})
