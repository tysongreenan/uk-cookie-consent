/**
 * Dispute Evidence Generator
 *
 * Pulls together what we have on file to respond to a Stripe chargeback:
 * user profile, audit log, service usage, and payment history.
 *
 * It goes to a bank, so it only says what the database shows, and a failed lookup throws:
 * evidence that wrongly says "0 banners" is worse than no evidence.
 */

import { createClient } from '@supabase/supabase-js'

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  // The public key would read nothing here, without an error.
  if (!url || !key) throw new Error('Supabase config missing: SUPABASE_SERVICE_ROLE_KEY is required for dispute evidence')
  return createClient(url, key)
}

export interface DisputeEvidence {
  generatedAt: string
  customer: {
    name: string | null
    email: string
    registeredAt: string
    upgradedAt: string | null
    stripeCustomerId: string
  }
  productDescription: string
  accessLog: Array<{
    action: string
    ip: string | null
    timestamp: string
    details: Record<string, unknown>
  }>
  serviceUsage: {
    bannersOnAccount: number
    bannerNames: string[]
  }
  payments: Array<{
    amount: number
    currency: string
    type: string
    createdAt: string
    stripePaymentIntentId: string | null
  }>
  accessActivityLogText: string
  summaryText: string
}

const PRODUCT_DESCRIPTION =
  'cookie-banner.ca Pro Plan. A premium digital SaaS service providing GDPR/PECR-compliant cookie consent banner management for websites, including advanced customization, analytics, geo-targeting, and priority support. Access is delivered immediately upon purchase.'

const LOG_LIMIT = 500

const PAYMENT_TYPES: Record<string, string> = {
  one_time: 'one-time payment',
  subscription: 'annual subscription',
  subscription_renewal: 'annual subscription renewal',
}

function read<T>(what: string, result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(`${what} lookup failed: ${result.error.message}`)
  return result.data
}

export async function generateDisputeEvidence(
  stripeCustomerId: string
): Promise<DisputeEvidence | null> {
  const supabase = getSupabaseAdmin()

  // 1. Find user by Stripe customer ID
  const user = read('User', await supabase
    .from('User')
    .select('id, name, email, createdAt, upgradedAt, stripeCustomerId')
    .eq('stripeCustomerId', stripeCustomerId)
    .maybeSingle())

  if (!user) return null

  // This column has no time zone. It holds UTC.
  const registeredAt = new Date(`${user.createdAt}Z`)

  // 2. Pull audit log, banners and payments
  const [auditResult, bannerResult, paymentResult] = await Promise.all([
    supabase
      .from('audit_log')
      .select('action, ip_address, created_at, metadata')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(LOG_LIMIT),
    supabase
      .from('SimpleBanners')
      .select('name')
      .eq('userId', user.id),
    supabase
      .from('Payment')
      .select('amount, currency, status, paymentType, createdAt, stripePaymentIntentId')
      .eq('userId', user.id)
      .order('createdAt', { ascending: true }),
  ])
  // Read newest first, so a long history loses its oldest entries. Listed oldest first.
  const auditEntries = (read('audit_log', auditResult) || []).reverse()
  const logNote = auditEntries.length === LOG_LIMIT ? `Only the latest ${LOG_LIMIT} entries of the access log are counted here.` : null
  const banners = read('SimpleBanners', bannerResult) || []
  const payments = read('Payment', paymentResult) || []

  // 3. Format access log
  const accessLog = auditEntries.map((e) => ({
    action: e.action,
    ip: e.ip_address,
    timestamp: e.created_at,
    details: e.metadata || {},
  }))

  // 4. Logins and distinct IPs. Logins are saved without an IP address, other actions can have one.
  const loginEntries = accessLog.filter((e) => e.action === 'login')
  const distinctIps = new Set(accessLog.map((e) => e.ip).filter(Boolean)).size
  const firstLogin = loginEntries[0]?.timestamp
  const lastLogin = loginEntries[loginEntries.length - 1]?.timestamp

  // 5. Build access activity log text
  const accessLines = [
    `Customer: ${user.name || 'N/A'} (${user.email})`,
    `Account created: ${formatDate(registeredAt)}`,
    user.upgradedAt ? `Account upgraded to Pro plan: ${formatDate(user.upgradedAt)}` : null,
    'Our access log started on 2026-11-04 and keeps the last 13 months.',
    logNote,
    loginEntries.length > 0 ? `Logins on record: ${loginEntries.length}` : null,
    distinctIps > 0 ? `Distinct IP addresses on record: ${distinctIps}` : null,
    firstLogin && !logNote ? `First login on record: ${formatDate(firstLogin)}` : null,
    lastLogin && (logNote || lastLogin !== firstLogin) ? `Last login on record: ${formatDate(lastLogin)}` : null,
    ...accessLog.map(
      (e) => `${formatDate(e.timestamp)} — ${e.action}${e.ip ? ` (IP: ${e.ip})` : ''}`
    ),
  ].filter(Boolean)

  // 6. Build summary text
  const summaryParts = [
    `This Stripe customer (${user.stripeCustomerId}) is the cookie-banner.ca account of ${user.name ? `${user.name} (${user.email})` : user.email}.`,
    `The account was created on ${formatDate(registeredAt)}${user.upgradedAt ? ` and upgraded to Pro on ${formatDate(user.upgradedAt)}` : ''}.`,
  ]

  if (payments.length > 0) {
    // The Stripe webhook marks all of a customer's payments, so a status can't say which one was disputed or refunded.
    const lines = payments.map((p) => {
      const status = ['succeeded', 'disputed', 'refunded'].includes(p.status) ? '' : `, ${p.status}`
      return `$${(p.amount / 100).toFixed(2)} ${p.currency.toUpperCase()} on ${formatDate(p.createdAt).slice(0, 10)} (${PAYMENT_TYPES[p.paymentType] || p.paymentType}${status})`
    })
    summaryParts.push(`Payments on record: ${lines.join(', ')}.`)
    if (payments.some((p) => p.status === 'refunded')) summaryParts.push('At least one payment was refunded in full.')
  }

  if (banners.length > 0) {
    summaryParts.push(`The account has ${banners.length} cookie banner${banners.length > 1 ? 's' : ''}.`)
  }

  if (loginEntries.length > 0) {
    summaryParts.push(
      `Its access log shows ${loginEntries.length} login${loginEntries.length > 1 ? 's' : ''}.`
    )
  }

  if (distinctIps > 0) {
    summaryParts.push(`Logged activity came from ${distinctIps} distinct IP address${distinctIps > 1 ? 'es' : ''}.`)
  }

  if (logNote) summaryParts.push(logNote)

  summaryParts.push(
    'The product is a self-service SaaS tool for cookie consent banner generation and management delivered immediately upon purchase.'
  )

  return {
    generatedAt: new Date().toISOString(),
    customer: {
      name: user.name,
      email: user.email,
      registeredAt: registeredAt.toISOString(),
      upgradedAt: user.upgradedAt ? new Date(user.upgradedAt).toISOString() : null,
      stripeCustomerId: user.stripeCustomerId,
    },
    productDescription: PRODUCT_DESCRIPTION,
    accessLog,
    serviceUsage: {
      bannersOnAccount: banners.length,
      bannerNames: banners.map((b) => b.name).filter(Boolean),
    },
    payments: payments.map((p) => ({
      amount: p.amount,
      currency: p.currency,
      type: p.paymentType,
      createdAt: new Date(p.createdAt).toISOString(),
      stripePaymentIntentId: p.stripePaymentIntentId,
    })),
    accessActivityLogText: accessLines.join('\n'),
    summaryText: summaryParts.join(' '),
  }
}

function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
}
