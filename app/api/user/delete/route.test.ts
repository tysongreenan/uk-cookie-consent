import { beforeEach, describe, expect, it, vi } from 'vitest'

const { session, deleted, stripe } = vi.hoisted(() => ({
  session: { current: null as { user: { id: string; planTier: string } } | null },
  deleted: [] as string[],
  stripe: { retrieve: vi.fn(), cancel: vi.fn() },
}))

vi.mock('next-auth', () => ({ getServerSession: async () => session.current }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('stripe', () => ({ default: class { subscriptions = stripe } }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      const query: any = {
        select: () => query,
        delete: () => { deleted.push(table); return query },
        eq: () => query,
        single: async () => ({ data: { stripeSubscriptionId: 'sub_1' }, error: null }),
        then: (done: any) => done({ data: [], error: null }),
      }
      return query
    },
  }),
}))

import { DELETE } from './route'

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
    expect(stripe.retrieve).not.toHaveBeenCalled()
    expect(deleted).toEqual([])
  })

  it('cancels the plan with no extra options, so nothing is refunded or billed', async () => {
    expect((await deleteAccount()).status).toBe(200)
    expect(stripe.cancel.mock.calls).toEqual([['sub_1']])
    expect(deleted).toContain('User')
  })

  it('deletes nothing when the Stripe key is missing', async () => {
    vi.stubEnv('STRIPE_SECRET_KEY', '')
    const response = await deleteAccount()
    expect(response.status).toBe(502)
    expect((await response.json()).error).toContain('nothing was deleted')
    expect(deleted).toEqual([])
  })
})
