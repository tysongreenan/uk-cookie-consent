import { beforeEach, describe, expect, it, vi } from 'vitest'

const { session, deleted, stripe, options } = vi.hoisted(() => ({
  session: { current: null as { user: { id: string; planTier: string } } | null },
  /** Every delete with its filter, like 'User.id=user-1'. */
  deleted: [] as string[],
  stripe: { retrieve: vi.fn(), cancel: vi.fn() },
  /** What the Stripe and Supabase clients were made with. */
  options: { stripe: {} as Record<string, unknown>, supabaseKey: '' },
}))

vi.mock('next-auth', () => ({ getServerSession: async () => session.current }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('stripe', () => ({
  default: class {
    subscriptions = stripe
    constructor(_key: string, given: Record<string, unknown>) { options.stripe = given }
  },
}))
vi.mock('@supabase/supabase-js', () => ({
  createClient: (_url: string, key: string) => {
    options.supabaseKey = key
    return {
      from: (table: string) => {
        let deleting = false
        const query: any = {
          select: () => query,
          update: () => query,
          delete: () => { deleting = true; return query },
          eq: (column: string, value: string) => {
            if (deleting) deleted.push(`${table}.${column}=${value}`)
            return query
          },
          neq: () => query,
          maybeSingle: async () => ({ data: { stripeSubscriptionId: 'sub_1' }, error: null }),
          then: (done: any) => done({ data: [], error: null }),
        }
        return query
      },
    }
  },
}))

import { DELETE, maxDuration } from './route'

const deleteAccount = () => DELETE({} as never)

describe('DELETE /api/user/delete', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_made_up')
    session.current = { user: { id: 'user-1', planTier: 'pro' } }
    deleted.length = 0
    stripe.retrieve.mockReset().mockResolvedValue({ status: 'active' })
    stripe.cancel.mockReset().mockResolvedValue({ status: 'canceled' })
  })

  it('turns away someone who is not signed in', async () => {
    session.current = null
    expect((await deleteAccount()).status).toBe(401)
    expect(stripe.cancel).not.toHaveBeenCalled()
    expect(deleted).toEqual([])
  })

  it('deletes the signed-in person and nobody else', async () => {
    session.current = { user: { id: 'user-2', planTier: 'pro' } }
    expect((await deleteAccount()).status).toBe(200)
    expect(deleted).toContain('User.id=user-2')
    expect(deleted.filter((filter) => !filter.endsWith('=user-2'))).toEqual([])
  })

  it('cancels the plan with no extra options, so nothing is refunded or billed', async () => {
    expect((await deleteAccount()).status).toBe(200)
    expect(stripe.cancel.mock.calls).toEqual([['sub_1']])
  })

  // Stripe at its slowest takes 21 seconds, clearing the saved banners up to 6 more.
  it('has 60 seconds, and gives Stripe 5 with one retry, so the answer always comes in time', async () => {
    expect(maxDuration).toBe(60)
    await deleteAccount()
    expect(options.stripe).toMatchObject({ timeout: 5000, maxNetworkRetries: 1 })
  })

  it('deletes nothing when the Stripe key is missing', async () => {
    vi.stubEnv('STRIPE_SECRET_KEY', '')
    const response = await deleteAccount()
    expect(response.status).toBe(502)
    expect((await response.json()).error).toContain('nothing was deleted')
    expect(deleted).toEqual([])
  })

  it('never falls back to the public key, which would make every account look deleted', async () => {
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '')
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY', 'public-key')
    vi.resetModules()
    await import('./route')
    expect(options.supabaseKey).toBe('placeholder-key')
  })
})
