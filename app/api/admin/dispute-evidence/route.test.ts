import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

let fails = false
vi.mock('@/lib/dispute-evidence', () => ({
  generateDisputeEvidence: async (id: string) => {
    if (fails) throw new Error('Payment lookup failed: secret detail')
    return id === 'cus_1' ? { customer: { email: 'olive@example.test' } } : null
  },
}))

const get = async (query: string, authorization?: string) => {
  const { GET } = await import('./route')
  const res = await GET(new NextRequest(`https://x/api/admin/dispute-evidence${query}`, { headers: authorization ? { authorization } : {} }))
  return { status: res.status, body: await res.text(), cache: res.headers.get('cache-control') }
}

describe('chargeback evidence route', () => {
  beforeEach(() => {
    fails = false
    process.env.CRON_SECRET = 's3cret'
  })

  it('refuses without the secret, and with a wrong one', async () => {
    for (const header of [undefined, 'Bearer nope', 'Bearer ', 's3cret']) {
      expect(await get('?customerId=cus_1', header)).toMatchObject({ status: 401, body: '{"error":"Unauthorized"}' })
    }
  })

  it('refuses everybody when the secret is not set', async () => {
    delete process.env.CRON_SECRET
    expect((await get('?customerId=cus_1', 'Bearer undefined')).status).toBe(401)
    process.env.CRON_SECRET = ''
    expect((await get('?customerId=cus_1', 'Bearer ')).status).toBe(401)
  })

  it('returns the evidence by customer ID, tells everybody not to store it, and logs who was looked up', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const r = await get('?customerId=cus_1', 'Bearer s3cret')
    expect(r).toMatchObject({ status: 200, cache: 'no-store' })
    expect(r.body).toContain('olive@example.test')
    expect(log.mock.calls).toEqual([['[ADMIN] Dispute evidence read for', 'cus_1']])
  })

  // The address of every request is logged, so an email in it would be too.
  it('does not take an email address', async () => {
    expect((await get('?email=olive%40example.test', 'Bearer s3cret')).status).toBe(400)
  })

  it('says when there is nobody to report on, or nothing was asked', async () => {
    expect((await get('?customerId=cus_nobody', 'Bearer s3cret')).status).toBe(404)
    expect((await get('', 'Bearer s3cret')).status).toBe(400)
  })

  it('answers 500 without details when a lookup fails', async () => {
    fails = true
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = await get('?customerId=cus_1', 'Bearer s3cret')
    expect(r.status).toBe(500)
    expect(r.body).not.toContain('secret detail')
    expect(log).toHaveBeenCalled()
  })

  // Without this, Next 14 keeps the first database answer and serves it for good.
  it('never serves a cached answer', async () => {
    expect((await import('./route')).fetchCache).toBe('force-no-store')
  })
})
