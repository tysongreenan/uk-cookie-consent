import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isBannerStopped, stoppedCdnCache } from './plan-stop'
import { fakeSupabase } from './test-support/fake-supabase'

const NOW = new Date('2027-03-20T12:00:00Z')
let periods: Record<string, unknown>[] = []
let answer: (() => Promise<{ data: unknown; error: unknown }>) | null
const supabase = {
  from: (table: string) => {
    const real = fakeSupabase({ view_periods: periods }).from(table)
    const { maybeSingle } = real
    real.maybeSingle = () => (answer ? answer() : maybeSingle())
    return real
  },
} as any

const stopped = (tiers: (string | null)[] = ['free']) => isBannerStopped(supabase, { id: 'ann', tiers }, NOW)

const march = (stops_at: string | null, extra = {}) => ({ account_id: 'ann', kind: 'month', starts_on: '2027-03-01', ends_on: '2027-04-01', stops_at, ...extra })

beforeEach(() => {
  vi.stubEnv('NEW_PRICING_FROM', '2027-01-01')
  periods = [march('2027-03-20T11:59:59Z')]
  answer = null
})
afterEach(() => vi.unstubAllEnvs())

describe('stopping a banner', () => {
  it('stops a free banner once its stop time has passed, for this month only', async () => {
    expect(await stopped()).toBe(true)
    periods = [march('2027-03-20T12:00:01Z')]
    expect(await stopped()).toBe(false)
    const over = '2027-02-20T00:00:00Z'
    periods = [march(over, { starts_on: '2027-02-01', ends_on: '2027-03-01' }), march(over, { account_id: 'bob' }), march(null)]
    expect(await stopped()).toBe(false)
  })

  it('also stops one whose Free month started partway, after a paid plan', async () => {
    periods = [march(null), march('2027-03-19T00:00:00Z', { starts_on: '2027-03-08' })]
    expect(await stopped()).toBe(true)
  })

  it.each(['starter', 'pro', 'pro_lifetime', 'pro_annual', 'business', 'business_max', 'enterprise', 'something-new'])('never stops %s', async (tier) => {
    answer = async () => { throw new Error('must not even ask') }
    expect(await stopped([tier])).toBe(false)
    // One side of a shared workspace paying is enough.
    expect(await stopped(['free', tier])).toBe(false)
    expect(await stopped([tier, 'free'])).toBe(false)
  })

  it('keeps the banner showing when the answer is missing, an error, or no answer', async () => {
    periods = []
    expect(await stopped()).toBe(false)
    answer = async () => ({ data: null, error: { message: 'down' } })
    expect(await stopped()).toBe(false)
    answer = async () => { throw new Error('timeout') }
    expect(await stopped()).toBe(false)
  })

  it('does nothing with the switch off', async () => {
    vi.stubEnv('NEW_PRICING_FROM', '')
    expect(await stopped()).toBe(false)
  })

  it('never lets the CDN keep "stopped" into the next month', () => {
    expect(stoppedCdnCache(NOW)).toBe('public, s-maxage=300')
    expect(stoppedCdnCache(new Date('2027-03-31T23:59:00Z'))).toBe('public, s-maxage=60')
  })
})
