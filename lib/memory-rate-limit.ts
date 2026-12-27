/**
 * Rate limiter that counts in this server's own memory.
 *
 * For the public endpoints customer sites call on every visit: banner.js,
 * a11y.js, track and consent-log. Counting those in Postgres cost one database
 * write per request and stored every visitor's IP address.
 *
 * The trade-off: each running server counts on its own, so somebody spread
 * across several servers gets the limit on each. That is enough to stop one
 * visitor hammering a public script. Sign-in and password limits must hold
 * across all servers, so they stay in lib/rate-limit.ts.
 */
interface MemoryRateLimitOptions {
  windowMs: number
  maxRequests: number
  /** Most IPs remembered at once. Past it the oldest is forgotten, so a flood of IPs can't fill memory. */
  maxEntries?: number
}

export class MemoryRateLimit {
  private entries = new Map<string, { count: number; resetTime: number }>()
  private windowMs: number
  private maxRequests: number
  private maxEntries: number

  constructor({ windowMs, maxRequests, maxEntries = 10_000 }: MemoryRateLimitOptions) {
    this.windowMs = windowMs
    this.maxRequests = maxRequests
    this.maxEntries = maxEntries
  }

  /** Same shape as RateLimit.check in lib/rate-limit.ts, so the two can be swapped. */
  async check(req: Request): Promise<{ allowed: boolean; remaining: number; resetTime: number }> {
    const now = Date.now()
    this.dropExpired(now)

    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown'
    let entry = this.entries.get(ip)
    if (!entry) {
      if (this.entries.size >= this.maxEntries) this.entries.delete(this.entries.keys().next().value!)
      entry = { count: 0, resetTime: now + this.windowMs }
      this.entries.set(ip, entry)
    }
    entry.count++

    return {
      allowed: entry.count <= this.maxRequests,
      remaining: Math.max(0, this.maxRequests - entry.count),
      resetTime: entry.resetTime,
    }
  }

  /** Every entry lives equally long and a Map keeps insertion order, so expired ones are always at the front. */
  private dropExpired(now: number) {
    const entries = this.entries.entries()
    for (let next = entries.next(); !next.done && next.value[1].resetTime <= now; next = entries.next()) {
      this.entries.delete(next.value[0])
    }
  }
}
