import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Stand-in for the live database: the same column names, and like live it refuses a column it doesn't have.
const COLUMNS: Record<string, string[]> = {
  User: ['id', 'name', 'email', 'createdAt', 'planTier', 'upgradedAt', 'stripeCustomerId'],
  audit_log: ['action', 'ip_address', 'created_at', 'metadata', 'user_id'],
  SimpleBanners: ['id', 'name', 'createdAt', 'userId'],
  Payment: ['amount', 'currency', 'status', 'paymentType', 'planTier', 'createdAt', 'stripePaymentIntentId', 'userId'],
}
let tables: Record<string, Record<string, unknown>[]>
let broken = ''
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      let rows = tables[table]
      let error = table === broken ? { message: 'timeout' } : null
      const need = (column: string) => {
        if (!COLUMNS[table].includes(column)) error = { message: `column ${table}.${column} does not exist` }
      }
      const answer = () => (error ? { data: null, error } : { data: rows, error: null })
      const q: any = {
        select: (columns: string) => { columns.split(',').forEach((c) => need(c.trim())); return q },
        eq: (column: string, value: unknown) => { need(column); rows = rows.filter((r) => r[column] === value); return q },
        order: (column: string, { ascending = true } = {}) => {
          need(column)
          rows = [...rows].sort((a, b) => (String(a[column]) < String(b[column]) ? -1 : 1) * (ascending ? 1 : -1))
          return q
        },
        limit: (n: number) => { rows = rows.slice(0, n); return q },
        maybeSingle: async () => (error ? answer() : { data: rows[0] ?? null, error: null }),
        then: (ok: (v: unknown) => unknown) => ok(answer()),
      }
      return q
    },
  }),
}))

const evidence = async (customer: string) => (await import('./dispute-evidence')).generateDisputeEvidence(customer)
const TZ = process.env.TZ

describe('chargeback evidence', () => {
  beforeEach(() => {
    broken = ''
    Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: 'https://s', SUPABASE_SERVICE_ROLE_KEY: 'k', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY: 'public' })
    // createdAt has no time zone on live, upgradedAt does. The webhook moves a disputed customer to free before this runs.
    const user = { name: 'Olive', planTier: 'free', createdAt: '2026-11-10T23:30:00.123', upgradedAt: '2026-11-11T00:10:00+00:00' }
    tables = {
      User: [
        { ...user, id: 'annual', email: 'annual@example.test', stripeCustomerId: 'cus_annual' },
        { ...user, id: 'lifetime', email: 'lifetime@example.test', stripeCustomerId: 'cus_lifetime' },
        { ...user, id: 'unpaid', email: 'unpaid@example.test', stripeCustomerId: 'cus_unpaid' },
      ],
      audit_log: [
        { user_id: 'annual', action: 'login', ip_address: null, created_at: '2026-11-11T08:00:00+00:00', metadata: {} },
        { user_id: 'annual', action: 'banner.update', ip_address: '203.0.113.7', created_at: '2026-11-12T08:00:00+00:00', metadata: {} },
        { user_id: 'annual', action: 'login', ip_address: null, created_at: '2026-12-01T08:00:00+00:00', metadata: {} },
      ],
      SimpleBanners: ['Shop', 'Blog', 'Docs'].map((name, i) => ({ id: `b${i}`, name, userId: 'annual' })),
      Payment: [
        { userId: 'annual', amount: 9900, currency: 'usd', status: 'disputed', paymentType: 'subscription', createdAt: '2026-11-11T00:10:00+00:00', stripePaymentIntentId: null },
        { userId: 'annual', amount: 7900, currency: 'cad', status: 'refunded', paymentType: 'subscription_renewal', createdAt: '2026-12-20T00:10:00+00:00', stripePaymentIntentId: null },
        { userId: 'lifetime', amount: 4900, currency: 'usd', status: 'disputed', paymentType: 'one_time', createdAt: '2026-11-11T00:10:00+00:00', stripePaymentIntentId: 'pi_1' },
      ],
    }
  })
  afterEach(() => { process.env.TZ = TZ })

  it('counts the banners and describes the payments that are on file', async () => {
    const e = (await evidence('cus_annual'))!
    expect(e.serviceUsage).toEqual({ bannersOnAccount: 3, bannerNames: ['Shop', 'Blog', 'Docs'] })
    expect(e.summaryText).toContain('The account has 3 cookie banners.')
    expect(e.summaryText).toContain('$99.00 USD on 2026-11-11 (annual subscription), $79.00 CAD on 2026-12-20 (annual subscription renewal).')
    expect(e.payments.map((p) => [p.amount, p.type])).toEqual([[9900, 'subscription'], [7900, 'subscription_renewal']])
  })

  // The Stripe webhook marks every payment of a customer, not just the one that was refunded or disputed.
  it('says there was a refund, but not which payment it was', async () => {
    const e = (await evidence('cus_annual'))!
    expect(e.summaryText).toContain('At least one payment was refunded in full.')
    expect(e.summaryText.match(/refund/g)).toHaveLength(1)
    for (const p of e.payments) expect(p).not.toHaveProperty('status')
    expect((await evidence('cus_lifetime'))!.summaryText).not.toMatch(/refund/i)
  })

  it('only says "one-time payment" for a customer who made one', async () => {
    expect((await evidence('cus_lifetime'))!.summaryText).toContain('$49.00 USD on 2026-11-11 (one-time payment)')
    const annual = JSON.stringify(await evidence('cus_annual'))
    expect(annual).not.toMatch(/one-time|lifetime/i)
  })

  it('names no amount when no payment is on file', async () => {
    const e = (await evidence('cus_unpaid'))!
    expect(e.payments).toEqual([])
    expect(e.summaryText).not.toMatch(/\$|payment/i)
  })

  it('does not claim things the database cannot know', async () => {
    const e = (await evidence('cus_annual'))!
    expect(e.summaryText).toContain('This Stripe customer (cus_annual) is the cookie-banner.ca account of Olive (annual@example.test).')
    for (const customer of ['cus_annual', 'cus_lifetime', 'cus_unpaid']) {
      const text = (await evidence(customer))!.summaryText
      expect(text).not.toMatch(/authorized|actively|creating|no communication|did not contact/i)
    }
    // After a dispute the webhook has already moved them to the free plan.
    expect(e.customer).not.toHaveProperty('planTier')
    // Sign-ins are logged without an IP address.
    expect(e.summaryText).toContain('2 logins.')
    expect(e.summaryText + e.accessActivityLogText).not.toMatch(/0 distinct/)
  })

  it('with a long history, uses the newest 500 log entries and says so', async () => {
    const at = (i: number) => new Date(Date.UTC(2026, 10, 11) + i * 3_600_000).toISOString()
    // A login, 499 banner edits, a login. The first one doesn't fit.
    tables.audit_log = Array.from({ length: 501 }, (_, i) => ({ user_id: 'annual', action: i % 500 ? 'banner.update' : 'login', ip_address: null, created_at: at(i), metadata: {} }))
    const e = (await evidence('cus_annual'))!
    expect(e.accessLog.map((l) => l.timestamp)).toEqual(Array.from({ length: 500 }, (_, i) => at(i + 1)))
    expect(e.accessActivityLogText).toContain(`Last login on record: ${at(500).slice(0, 10)} ${at(500).slice(11, 19)} UTC`)
    expect(e.accessActivityLogText).not.toContain('First login')
    for (const text of [e.summaryText, e.accessActivityLogText]) expect(text).toContain('Only the latest 500 entries of the access log are counted here.')

    tables.audit_log = tables.audit_log.slice(0, 499)
    const short = (await evidence('cus_annual'))!
    expect(short.accessActivityLogText).toContain('First login on record: 2026-11-11 00:00:00 UTC')
    expect(short.summaryText + short.accessActivityLogText).not.toContain('Only the latest')
  })

  it('reads the sign-up date as UTC wherever it runs', async () => {
    process.env.TZ = 'America/Toronto'
    const e = (await evidence('cus_annual'))!
    expect(e.customer.registeredAt).toBe('2026-11-10T23:30:00.123Z')
    expect(e.accessActivityLogText).toContain('Account created: 2026-11-10 23:30:00 UTC')
    expect(e.customer.upgradedAt).toBe('2026-11-11T00:10:00.000Z')
  })

  for (const table of ['User', 'audit_log', 'SimpleBanners', 'Payment']) {
    it(`fails when ${table} can't be read, instead of leaving it out`, async () => {
      broken = table
      await expect(evidence('cus_annual')).rejects.toThrow(/timeout/)
    })
  }

  it('fails without the service key, because the public key would quietly read nothing', async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY
    await expect(evidence('cus_annual')).rejects.toThrow(/SUPABASE_SERVICE_ROLE_KEY/)
  })

  it('returns nothing for an unknown customer', async () => {
    expect(await evidence('cus_nobody')).toBeNull()
  })
})
