/**
 * check_rate_limit as it runs on live: one window, counting every call. `hits` lets a test read or clear the counters.
 */
export function fakeRateLimit() {
  const hits = new Map<string, number>()
  const check_rate_limit = ({ p_key, p_max_requests }: Record<string, any>) => {
    const count = (hits.get(p_key) ?? 0) + 1
    hits.set(p_key, count)
    return [{ allowed: count <= p_max_requests, remaining: Math.max(p_max_requests - count, 0), reset_at: new Date().toISOString() }]
  }
  return { hits, check_rate_limit }
}
