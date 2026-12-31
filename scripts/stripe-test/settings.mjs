import { createHmac } from 'node:crypto'
import Stripe from 'stripe'

export const PROXY_PORT = Number(process.env.STRIPE_TEST_PORT || 4079)
/** What everything but proxy.mjs uses instead of the key. */
export const NOT_A_KEY = 'sk_test_not_a_key'

/** The key, or an error that doesn't repeat it. Live keys start with sk_live_ or rk_live_. */
export function testKey(text) {
  const key = String(text).trim()
  if (!key) throw new Error('there is no key. Put the path of a file with one in STRIPE_TEST_KEY_FILE.')
  if (!/^[sr]k_test_\w+$/.test(key)) throw new Error('this is not a Stripe TEST key. It has to start with sk_test_ or rk_test_.')
  return key
}

/** Stripe's test mode, by way of proxy.mjs. */
export const testStripe = () => new Stripe(NOT_A_KEY, { apiVersion: '2025-09-30.clover', host: 'localhost', port: PROXY_PORT, protocol: 'http' })
export const testIds = async () => (await fetch(`http://localhost:${PROXY_PORT}/ids`, { headers: { Authorization: `Bearer ${NOT_A_KEY}` } })).json()

/** The events our live webhook gets. */
export const EVENTS = ['checkout.session.completed', 'invoice.paid', 'customer.subscription.updated', 'customer.subscription.deleted', 'payment_intent.succeeded', 'payment_intent.payment_failed', 'charge.refunded', 'charge.dispute.created']

/** Hands an event to the site like Stripe does, signed. */
export async function deliver(event, { app, secret, now = Date.now() }) {
  const payload = JSON.stringify(event)
  const time = Math.floor(now / 1000)
  const signature = createHmac('sha256', secret).update(`${time}.${payload}`).digest('hex')
  const answer = await fetch(`http://localhost:${app}/api/stripe/webhook`, { method: 'POST', body: payload, headers: { 'stripe-signature': `t=${time},v1=${signature}` } })
  return { status: answer.status, body: await answer.text() }
}

/** Test events nobody asked for before, oldest first. Starts at the moment it is made. */
export function eventReader(stripe, since = Math.floor(Date.now() / 1000)) {
  const seen = new Set()
  return async () => {
    const found = await stripe.events.list({ limit: 100, types: EVENTS, created: { gte: since } }).autoPagingToArray({ limit: 5000 })
    const fresh = found.filter((event) => !seen.has(event.id)).reverse()
    fresh.forEach((event) => seen.add(event.id))
    return fresh
  }
}
