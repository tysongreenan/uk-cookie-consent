/**
 * A stand-in for the few Stripe calls the site makes, for scripts/pricing-demo.mjs. The
 * payment page has one button and takes no card. It sends the site the same signed events
 * Stripe would, so what follows a payment is the site's own code.
 */
import { createHmac, randomUUID } from 'node:crypto'

const newId = (prefix) => `${prefix}_${randomUUID().replace(/-/g, '')}`
const price = (plan, lookup_key, usd, yearly = true) => ({
  id: `price_${plan}`, object: 'price', active: true, currency: 'usd', unit_amount: usd * 100, lookup_key, metadata: yearly ? { plan } : { kind: 'topup' },
  recurring: yearly ? { interval: 'year', interval_count: 1 } : null,
})
const prices = [
  price('starter', 'starter_yearly_usd', 49), price('pro_annual', null, 99), price('business', 'business_yearly_usd', 199),
  price('business_max', 'business_max_yearly_usd', 325), price('topup', 'views_topup_usd', 5, false),
]
const LOYALTY_OFF = 5000
const names = { price_starter: 'Starter', price_pro_annual: 'Pro', price_business: 'Business, 1 million views', price_business_max: 'Business, 6 million views', price_topup: 'More banner views' }
const priceById = (id) => prices.find((p) => p.id === id)
const dollars = (cents) => `$${(cents / 100).toFixed(2)}`

/** "a[b][0][c]=1" becomes { a: { b: { 0: { c: '1' } } } }. */
function parseForm(text) {
  const root = {}
  for (const [key, value] of new URLSearchParams(text)) {
    const path = key.split(/[[\]]+/).filter(Boolean)
    if (path.includes('__proto__')) continue
    const last = path.pop()
    path.reduce((at, part) => (at[part] ??= {}), root)[last] = value
  }
  return root
}

const page = (session) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Demo payment page</title>
<style>body{font:16px/1.5 system-ui;max-width:28rem;margin:4rem auto;padding:0 1.25rem}button{font:inherit;width:100%;padding:.8rem;border:0;border-radius:.5rem;background:#0e768c;color:#fff;cursor:pointer}a{color:#0e768c}</style>
<p>Demo payment page. No card, no money. The real one is Stripe's.</p><h1>${session.name}</h1><p>${session.line}</p>
<form method="post"><button>Pay ${dollars(session.amount_total)} (pretend)</button></form><p><a href="${session.cancel_url}">Go back without paying</a></p></html>`

export function fakeStripe({ app, secret, tables }) {
  const sessions = new Map()
  const subscriptions = new Map()
  const subscribe = (priceId, metadata, id = newId('sub')) => {
    const subscription = {
      id, object: 'subscription', status: 'active', cancel_at_period_end: false, cancel_at: null, metadata,
      items: { data: [{ id: newId('si'), price: priceById(priceId) }] },
    }
    subscriptions.set(id, subscription)
    return subscription
  }
  // Accounts that already pay have a subscription here too.
  for (const user of tables.User) {
    if (user.stripeSubscriptionId) subscribe(`price_${user.planTier}`, { cancelTo: 'free' }, user.stripeSubscriptionId)
  }

  async function send(type, object) {
    const payload = JSON.stringify({ id: newId('evt'), object: 'event', type, data: { object } })
    const time = Math.floor(Date.now() / 1000)
    const signature = createHmac('sha256', secret).update(`${time}.${payload}`).digest('hex')
    const answer = await fetch(`http://localhost:${app}/api/stripe/webhook`, { method: 'POST', body: payload, headers: { 'stripe-signature': `t=${time},v1=${signature}` } })
    if (!answer.ok) console.error(`Demo payment event ${type} answered ${answer.status}`)
  }
  /** Stripe's events take a moment too. */
  const sendSoon = (type, object) => setTimeout(() => send(type, object).catch(console.error), 1500)

  /** Marks a session as paid and says where the buyer goes next. */
  function pay(session) {
    if (session.payment_status === 'paid') return session.success_url
    session.payment_status = 'paid'
    if (session.change) {
      const subscription = subscriptions.get(session.change.subscription)
      subscription.items.data[0].price = session.change.price
      sendSoon('customer.subscription.updated', subscription)
      return session.success_url
    }
    if (session.mode === 'subscription') session.subscription = subscribe(session.priceId, session.metadata).id
    else session.payment_intent = newId('pi')
    sendSoon('checkout.session.completed', session)
    return session.success_url.replace('{CHECKOUT_SESSION_ID}', session.id)
  }

  function startCheckout(form) {
    const item = Object.values(form.line_items)[0]
    const chosen = priceById(item.price)
    const yearly = form.mode === 'subscription'
    return {
      id: newId('cs_test'), object: 'checkout.session', mode: form.mode, metadata: form.metadata, priceId: chosen.id, currency: 'usd', payment_status: 'unpaid',
      customer: form.customer || newId('cus'), amount_total: chosen.unit_amount * Number(item.quantity) - (form.discounts ? LOYALTY_OFF : 0),
      success_url: form.success_url, cancel_url: form.cancel_url, name: names[chosen.id],
      line: yearly ? 'Billed once a year.' : `${Number(form.metadata.views).toLocaleString('en-US')} views, one payment.`,
    }
  }

  function startChange(form) {
    const { subscription, items } = form.flow_data.subscription_update_confirm
    const next = priceById(Object.values(items)[0].price)
    const now = subscriptions.get(subscription).items.data[0].price
    return {
      id: newId('bps'), change: { subscription, price: next }, name: names[next.id], amount_total: Math.round((next.unit_amount - now.unit_amount) / 2),
      line: `You have ${names[now.id]}. This is the difference for the rest of your year, as if half of it were left.`,
      success_url: form.flow_data.after_completion.redirect.return_url, cancel_url: form.return_url,
    }
  }

  return function answer(request, response, url, body) {
    const json = (value, status = 200) => {
      response.writeHead(status, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify(value))
    }
    const found = (value) => (value ? json(value) : json({ error: { type: 'invalid_request_error', message: 'Not in the demo' } }, 404))
    const html = (value, status = 200) => {
      response.writeHead(status, { 'Content-Type': 'text/html' })
      response.end(value)
    }
    const base = `http://${request.headers.host}`
    const open = (session) => {
      sessions.set(session.id, session)
      json({ ...session, url: `${base}/pay/${session.id}` })
    }

    if (url.pathname === '/portal') return html('<p style="font:16px system-ui;margin:3rem">Demo: here Stripe shows receipts, the card on file, cancelling and moving to a smaller plan.</p>')
    if (url.pathname.startsWith('/pay/')) {
      const session = sessions.get(url.pathname.slice(5))
      if (!session) return html('This demo payment is gone. Start again.', 404)
      if (request.method !== 'POST') return html(page(session))
      response.writeHead(303, { Location: pay(session) })
      return response.end()
    }

    const [, , kind, one, two] = url.pathname.split('/')
    const creating = request.method === 'POST'
    if (kind === 'prices') return one ? found(priceById(one)) : json({ object: 'list', data: prices.filter((p) => p.lookup_key === url.searchParams.get('lookup_keys[0]')) })
    if (kind === 'coupons') return json({ id: one, valid: true, amount_off: LOYALTY_OFF, percent_off: null, currency: 'usd', duration: 'forever' })
    if (kind === 'subscriptions') return found(subscriptions.get(one))
    if (kind === 'invoices') return json({ object: 'list', data: [] })
    if (kind === 'checkout') return creating ? open(startCheckout(parseForm(body))) : found(sessions.get(two))
    if (kind === 'billing_portal') {
      const form = parseForm(body)
      return form.flow_data ? open(startChange(form)) : json({ id: newId('bps'), url: `${base}/portal` })
    }
    return found(null)
  }
}
