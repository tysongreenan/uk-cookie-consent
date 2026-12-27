import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRateLimit } from './memory-rate-limit'

const from = (ip: string) => new Request('https://x/', { headers: { 'x-forwarded-for': ip } })

describe('MemoryRateLimit', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('allows the limit, then blocks until the window is over', async () => {
    const limit = new MemoryRateLimit({ windowMs: 60_000, maxRequests: 2 })
    const resetTime = Date.now() + 60_000
    expect(await limit.check(from('1.1.1.1'))).toEqual({ allowed: true, remaining: 1, resetTime })
    vi.advanceTimersByTime(30_000)
    expect(await limit.check(from('1.1.1.1'))).toEqual({ allowed: true, remaining: 0, resetTime })
    expect(await limit.check(from('1.1.1.1'))).toEqual({ allowed: false, remaining: 0, resetTime })
    vi.advanceTimersByTime(30_000)
    expect((await limit.check(from('1.1.1.1'))).allowed).toBe(true)
  })

  it('counts each visitor separately, by the first forwarded address', async () => {
    const limit = new MemoryRateLimit({ windowMs: 60_000, maxRequests: 1 })
    expect((await limit.check(from('1.1.1.1, 10.0.0.1'))).allowed).toBe(true)
    expect((await limit.check(from('2.2.2.2, 10.0.0.1'))).allowed).toBe(true)
    expect((await limit.check(from('1.1.1.1, 10.0.0.2'))).allowed).toBe(false)
  })

  it('forgets expired visitors and never holds more than its cap', async () => {
    const limit = new MemoryRateLimit({ windowMs: 60_000, maxRequests: 1, maxEntries: 3 })
    const size = () => (limit as unknown as { entries: Map<string, unknown> }).entries.size
    for (const ip of ['1', '2', '3', '4']) await limit.check(from(ip))
    expect(size()).toBe(3)
    // The newest visitors are still limited; the oldest made room.
    expect((await limit.check(from('4'))).allowed).toBe(false)
    expect((await limit.check(from('1'))).allowed).toBe(true)
    vi.advanceTimersByTime(60_000)
    await limit.check(from('5'))
    expect(size()).toBe(1)
  })
})
