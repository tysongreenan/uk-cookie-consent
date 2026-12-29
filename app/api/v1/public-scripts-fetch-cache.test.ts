import { describe, expect, it, vi } from 'vitest'

vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({}) }))

// Customer sites load these two scripts on every page. Without this setting
// Next 14 stored each database read in its fetch cache, which is billed per
// write and replayed old settings and old rate-limit answers.
describe('public script routes keep database reads out of the Next fetch cache', () => {
  it('banner.js', async () => {
    const route = await import('./banner.js/route')
    expect(route.fetchCache).toBe('force-no-store')
  })

  it('a11y.js', async () => {
    const route = await import('./a11y.js/route')
    expect(route.fetchCache).toBe('force-no-store')
  })
})
