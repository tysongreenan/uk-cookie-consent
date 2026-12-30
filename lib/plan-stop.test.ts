import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isBannerStopped, stoppedCdnCache } from './plan-stop'

const NOW = new Date('2027-03-20T12:00:00Z')
let row: { stops_at: string | null } | null = null
let answer: () => Promise<{ data: unknown; error: unknown }>
let filters: Record<string, string> = {}
const supabase = {
  from: () => {
    const q: any = {
      select: () => q,
      eq: (column: string, value: string) => { filters[column] = value; return q },
      abortSignal: () => q,
      maybeSingle: () => answer(),
    }
    return q
  },
} as any

const stopped = (tiers: (string | null)[] = ['free']) => isBannerStopped(supabase, { id: 'ann', tiers }, NOW)

beforeEach(() => {
  vi.stubEnv('NEW_PRICING_FROM', '2027-01-01')
  row = { stops_at: '2027-03-20T11:59:59Z' }
  filters = {}
  answer = async () => ({ data: row, error: null })
})
afterEach(() => vi.unstubAllEnvs())

describe('stopping a banner', () => {
  it('stops a free banner once its stop time has passed, for this month only', async () => {
    expect(await stopped()).toBe(true)
    expect(filters).toEqual({ account_id: 'ann', month: '2027-03-01' })
    row = { stops_at: '2027-03-20T12:00:01Z' }
    expect(await stopped()).toBe(false)
  })

  it.each(['starter', 'pro', 'pro_lifetime', 'pro_annual', 'business', 'business_max', 'enterprise', 'something-new'])('never stops %s', async (tier) => {
    answer = async () => { throw new Error('must not even ask') }
    expect(await stopped([tier])).toBe(false)
    // One side of a shared workspace paying is enough.
    expect(await stopped(['free', tier])).toBe(false)
    expect(await stopped([tier, 'free'])).toBe(false)
  })

  it('keeps the banner showing when the answer is missing, an error, or no answer', async () => {
    row = null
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
