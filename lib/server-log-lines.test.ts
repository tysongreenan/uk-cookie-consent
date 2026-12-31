import { inspect } from 'node:util'
import bcrypt from 'bcryptjs'
import { NextRequest } from 'next/server'
import Stripe from 'stripe'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PLAN_SETTINGS } from '@/lib/plan-settings'
import { fakeRateLimit } from '@/lib/test-support/fake-rate-limit'
import { fakeSupabase } from '@/lib/test-support/fake-supabase'
import { planFunctions } from '../scripts/pricing-demo-functions.mjs'

// Server log lines carry ids, never who the person is. Each path below runs as it does in
// production, with a made-up person, and nothing about them may reach the console.
const h = vi.hoisted(() => ({
  tables: {} as Record<string, any[]>,
  rpcs: {} as Record<string, any>,
  subscription: null as any,
}))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => fakeSupabase(h.tables, h.rpcs) }))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined, set: () => {} }) }))
vi.mock('@/lib/audit-log', () => ({ logActivity: vi.fn(), AuditAction: {} }))
vi.mock('@/lib/posthog-server', () => ({ capturePlanned: vi.fn(), identityForUser: async () => ({ distinctId: 'u1' }) }))
vi.mock('@/lib/admin-email', () => ({ notifyAdmins: async () => true }))
vi.mock('@/lib/dispute-evidence', () => ({ generateDisputeEvidence: vi.fn(async () => ({})) }))
vi.mock('@/lib/banner-cache', () => ({ invalidateBannerCache: async () => {} }))
const stripe = new Stripe('sk_test_x')
vi.mock('@/lib/stripe-client', () => ({
  getStripe: () => ({
    webhooks: stripe.webhooks,
    subscriptions: { retrieve: async () => h.subscription },
    paymentIntents: { retrieve: async () => ({ metadata: {}, customer: 'cus_1' }) },
    invoices: { list: async () => ({ data: [] }) },
    invoicePayments: { list: async () => ({ data: [] }) },
  }),
}))
vi.mock('next-auth', async (original) => ({
  ...(await original<typeof import('next-auth')>()),
  getServerSession: async () => ({ user: { id: 'u1', currentTeamId: 't1', name: 'Quill Marlowe', email: 'owner.person@example.test' } }),
}))
vi.mock('@/lib/team-permissions', async (original) => ({
  ...(await original<typeof import('@/lib/team-permissions')>()),
  requireTeamPermission: async () => ({ success: true, userRole: 'owner' }),
  resolveEffectivePlan: async () => ({ planTier: 'pro_annual' }),
}))
vi.mock('@/lib/email', async (original) => ({
  ...(await original<typeof import('@/lib/email')>()),
  sendTeamInvitationEmail: async () => false,
}))

vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://db.invalid')
vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key')
vi.stubEnv('NEXTAUTH_SECRET', 'test-secret')
vi.stubEnv('STRIPE_WEBHOOK_SECRET', 'whsec_test')
vi.stubEnv('NEW_PRICING_FROM', '2026-01-01')

import { POST as webhook } from '@/app/api/stripe/webhook/route'
import { POST as signInRoute } from '@/app/api/auth/signin/route'
import { POST as invite } from '@/app/api/workspace/invitations/route'
import { authOptions } from './auth'
import { cleanConsole } from './log-safe'
import { logAccountLockout, securityMonitor } from './security-monitor'

const EMAIL = 'marlowe.quill@example.test'
const IP = '203.0.113.77'
const PRIVATE = [EMAIL, 'owner.person@example.test', 'Quill', IP, 'First-pass-1']
const HASH = bcrypt.hashSync('First-pass-1', 4)

let printed: string[]
const output = () => printed.join('\n')
const nothingPrivate = () => {
  for (const value of PRIVATE) expect(output().toLowerCase()).not.toContain(value.toLowerCase())
}

beforeEach(() => {
  printed = []
  for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    vi.spyOn(console, method).mockImplementation((...args) => void printed.push(args.map((a) => (typeof a === 'string' ? a : inspect(a, { depth: 8 }))).join(' ')))
  }
  h.rpcs = { ...planFunctions(() => h.tables), check_rate_limit: fakeRateLimit().check_rate_limit }
  h.tables = {}
})
afterEach(() => vi.restoreAllMocks())

const person = (fields: object = {}) => ({ id: 'u1', email: EMAIL, name: 'Quill Marlowe', password: HASH, planTier: 'free', currentTeamId: null, stripeCustomerId: null, stripeSubscriptionId: null, createdAt: '2027-02-20', upgradedAt: null, ...fields })

describe('sign-in', () => {
  const authorize = (authOptions.providers.find((p) => p.id === 'credentials') as any).options.authorize
  const attempt = (password: string) => authorize({ email: EMAIL, password }, { headers: { 'x-forwarded-for': IP } })

  it.each([
    ['no account', [], 'no account found'],
    ['a Google-only account', [person({ password: null })], 'OAuth-only account: u1'],
    ['a wrong password', [person()], 'Invalid password for user: u1'],
  ])('failed with %s', async (_, users, line) => {
    h.tables.User = users
    await attempt('Wrong-pass-1').catch(() => {})
    expect(output()).toContain(line)
    nothingPrivate()
  })

  it.each([
    ['a new account', [], 'Created user + workspace for:'],
    ['an existing account', [person()], 'Linked to existing account: u1'],
  ])('with Google, %s', async (_, users, line) => {
    h.tables.User = users
    const user = { id: 'google-id', email: EMAIL, name: 'Quill Marlowe' }
    expect(await (authOptions.callbacks as any).signIn({ user, account: { provider: 'google' }, profile: { email_verified: true } })).toBe(true)
    expect(output()).toContain(line)
    nothingPrivate()
  })

  it('through the sign-in route', async () => {
    h.tables.User = [person()]
    await signInRoute(new NextRequest('http://x', { method: 'POST', headers: { 'x-forwarded-for': IP }, body: JSON.stringify({ email: EMAIL, password: 'Wrong-pass-1' }) }))
    expect(output()).toContain('LOGIN_FAILURE')
    nothingPrivate()
  })
})

it('security monitor, including its critical alert', () => {
  for (let i = 0; i < 3; i++) logAccountLockout(EMAIL, IP, 'Agent of Quill', 'too_many_tries')
  securityMonitor.detectSuspiciousActivity(IP, EMAIL)
  expect(output()).toContain('CRITICAL SECURITY EVENT')
  nothingPrivate()
})

describe('Stripe webhook', () => {
  const details = { email: EMAIL, name: 'Quill Marlowe' }
  const send = async (type: string, object: object, secret = 'whsec_test') => {
    const payload = JSON.stringify({ id: 'evt_1', object: 'event', created: Math.floor(Date.now() / 1000), type, data: { object: { customer_details: details, ...object } } })
    const signature = stripe.webhooks.generateTestHeaderString({ payload, secret })
    return (await webhook(new Request('http://x', { method: 'POST', body: payload, headers: { 'stripe-signature': signature } }) as any)).status
  }
  const subscription = { id: 'sub_1', status: 'active', billing_cycle_anchor: Date.UTC(2027, 1, 20) / 1000, metadata: { cancelTo: 'free' }, items: { data: [{ price: { id: 'price_x', lookup_key: null, metadata: { plan: 'starter' } } }] } }
  const paid = { id: 'cs_1', payment_status: 'paid', customer: 'cus_1', currency: 'usd' }
  const refund = { id: 'ch_1', customer: 'cus_1', payment_intent: 'pi_1', amount: 9900, amount_refunded: 9900, refunded: true, metadata: {}, billing_details: details }
  const onPlan = { planTier: 'starter', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1' }

  it.each([
    ['yearly checkout', {}, 'checkout.session.completed', { ...paid, mode: 'subscription', subscription: 'sub_1', amount_total: PLAN_SETTINGS.starter.yearlyUsd * 100, metadata: { userId: 'u1', planTier: 'starter', billingCycle: 'annual' } }, 'upgraded to a paid plan'],
    ['one-time checkout', {}, 'checkout.session.completed', { ...paid, mode: 'payment', payment_intent: 'pi_1', amount_total: 9900, metadata: { userId: 'u1', billingCycle: 'one_time' } }, 'upgraded to pro_lifetime'],
    ['renewal', onPlan, 'invoice.paid', { id: 'in_1', amount_paid: 5000, currency: 'usd', customer: 'cus_1', customer_email: EMAIL, billing_reason: 'subscription_cycle', parent: { subscription_details: { subscription: 'sub_1' } } }, 'Subscription renewed'],
    ['cancellation', onPlan, 'customer.subscription.deleted', subscription, 'Subscription canceled'],
    ['refund', onPlan, 'charge.refunded', refund, 'downgraded due to refund'],
    ['dispute', onPlan, 'charge.dispute.created', { id: 'dp_1', payment_intent: 'pi_1', amount: 9900 }, 'Chargeback handled'],
  ])('%s', async (_, account, type, object, line) => {
    h.tables = { User: [person(account)], SimpleBanners: [] }
    h.subscription = subscription
    expect(await send(type, object)).toBe(200)
    expect(output()).toContain(line)
    expect(output()).toContain('u1')
    nothingPrivate()
  })

  it('a bad signature', async () => {
    expect(await send('invoice.paid', { customer_email: EMAIL }, 'whsec_other')).toBe(400)
    expect(output()).toContain('Signature verification failed')
    nothingPrivate()
  })
})

it('invitation whose email could not be sent', async () => {
  h.tables = { User: [], TeamInvitation: [] }
  const response = await invite(new Request('http://x', { method: 'POST', body: JSON.stringify({ email: EMAIL }) }) as any)
  expect(response.status).toBeGreaterThanOrEqual(400)
  expect(output()).toContain('Failed to send invitation email')
  nothingPrivate()
})

describe('the net under every server log line', () => {
  const run = (...args: unknown[]) => {
    const lines: unknown[][] = []
    const target = { log: (...a: unknown[]) => void lines.push(a), info() {}, warn() {}, error() {}, debug() {} }
    cleanConsole(target)
    cleanConsole(target)
    target.log(...args)
    return inspect(lines, { depth: 8 })
  }

  it('cleans a database error that holds the row', () => {
    const line = run('Insert error:', { code: '23505', message: 'duplicate key value', details: `Key (email)=(${EMAIL}) already exists.`, userId: 'u1' })
    expect(line).not.toContain(EMAIL)
    for (const kept of ['Insert error:', '23505', 'duplicate key value', 'u1']) expect(line).toContain(kept)
    expect(run({ details: `Failing row contains (u1, ${EMAIL}, Quill Marlowe).` })).not.toContain('Quill')
  })

  it('cleans a thrown error, what hangs off it and what caused it', () => {
    const error = Object.assign(new Error(`Could not send to ${EMAIL} from ${IP}`), {
      cause: new Error(`invite /invite/abc-123 for ${EMAIL}`),
      statusCode: 422,
      raw: { email: EMAIL },
      payload: `{"name":"Quill Marlowe"}`,
    })
    const line = run('Send error:', error)
    for (const value of [EMAIL, IP, 'Quill', 'abc-123']) expect(line).not.toContain(value)
    for (const kept of ['Could not send to', 'server-log-lines.test', '422']) expect(line).toContain(kept)
  })

  it('cleans the piece of a request body that a parse error quotes', () => {
    for (const body of ['marlowe.quill@example.test', '{"password":First-pass-1}']) {
      let thrown: unknown
      try {
        JSON.parse(body)
      } catch (error) {
        thrown = error
      }
      const line = run('Registration error:', thrown)
      for (const piece of ['marlowe', 'First', 'passwor']) expect(line).not.toContain(piece)
      expect(line).toContain('is not valid JSON')
    }
  })

  it('stays quick on a very long line', () => {
    const started = performance.now()
    run('"a",'.repeat(250_000))
    expect(performance.now() - started).toBeLessThan(1000)
  })

  it('leaves times, ids and counts alone', () => {
    const line = run('at 12:34:56', { userId: 'u1', subscriptionId: 'sub_1', amount: 99 })
    for (const kept of ['12:34:56', 'sub_1', '99']) expect(line).toContain(kept)
  })

  it('is switched on when the server starts', async () => {
    const plain = console.log
    vi.stubEnv('NEXT_RUNTIME', '')
    const { register } = await import('../instrumentation')
    await register()
    expect(console.log).not.toBe(plain)
  })
})
