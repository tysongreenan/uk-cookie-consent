/**
 * A stand-in for the few Stripe calls the site makes, for scripts/pricing-demo.mjs. The
 * payment page has one button and takes no card. It sends the site the same signed events
 * Stripe would, so what follows a payment is the site's own code.
 */
import { createHmac, randomUUID } from 'node:crypto'

const newId = (prefix) => `${prefix}_${randomUUID().replace(/-/g, '')}`
/** `interval` is 'year' or 'month', or null for a single payment. */
const price = (plan, lookup_key, usd, interval = 'year') => ({
  id: `price_${plan}${interval === 'month' ? '_monthly' : ''}`, object: 'price', active: true, currency: 'usd', unit_amount: usd * 100, lookup_key, metadata: interval ? { plan } : { kind: 'topup' },
  recurring: interval ? { interval, interval_count: 1 } : null,
})
const prices = [
  price('starter', 'starter_yearly_usd', 49), price('pro_annual', null, 99), price('business', 'business_yearly_usd', 199),
  price('business_max', 'business_max_yearly_usd', 325), price('topup', 'views_topup_usd', 5, null),
  price('starter', 'starter_monthly_usd', 6, 'month'), price('pro_annual', 'pro_monthly_usd', 12, 'month'),
  price('business', 'business_monthly_usd', 24, 'month'), price('business_max', 'business_max_monthly_usd', 39, 'month'),
]
const LOYALTY_OFF = 5000
const names = { price_starter: 'Starter', price_pro_annual: 'Pro', price_business: 'Business, 1 million views', price_business_max: 'Business, 6 million views', price_topup: 'More banner views' }
const nameOf = (id) => names[id.replace('_monthly', '')]
const priceById = (id) => prices.find((p) => p.id === id)
/** The `n`th renewal after `start`. Someone from the 31st renews on the last day of a shorter month. */
export function renewal(start, interval, n = 1) {
  const from = new Date(start)
  const months = from.getUTCMonth() + n * (interval === 'month' ? 1 : 12)
  const lastDay = new Date(Date.UTC(from.getUTCFullYear(), months + 1, 0)).getUTCDate()
  return new Date(from).setUTCFullYear(from.getUTCFullYear(), months, Math.min(from.getUTCDate(), lastDay))
}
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

const style = '<style>body{font:16px/1.5 system-ui;max-width:28rem;margin:4rem auto;padding:0 1.25rem}form{margin:.75rem 0}button{font:inherit;width:100%;padding:.8rem;border:0;border-radius:.5rem;background:#0e768c;color:#fff;cursor:pointer}a{color:#0e768c}</style>'
const page = (session) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Demo payment page</title>${style}
<p>Demo payment page. No card, no money. The real one is Stripe's.</p><h1>${session.name}</h1><p>${session.line}</p>
<form method="post"><button>${session.button ?? (session.change?.later ? 'Confirm (pretend)' : `Pay ${dollars(session.amount_total)} (pretend)`)}</button></form>${session.change && !session.change.later ? `
<form method="post" action="?how=slow"><button>Pay, and the bank takes 20 seconds</button></form><form method="post" action="?how=fail"><button>Pay with a card that fails</button></form>` : ''}<p><a href="${session.cancel_url}">${session.button || session.change?.later ? 'Go back, change nothing' : 'Go back without paying'}</a></p></html>`

export function fakeStripe({ app, port, secret, tables, waiting = [] }) {
  /** Set on the list of accounts: every call then breaks off, as when Stripe can't be reached. */
  let down = false
  const sessions = new Map()
  /** Oldest first. */
  const invoices = []
  const invoice = (subscription, billing_reason, lines, status = 'paid', at = Date.now()) => {
    const id = newId('in')
    const created = Math.floor(at / 1000)
    const made = {
      id, object: 'invoice', created, subscription: subscription.id, customer: subscription.customer, status, billing_reason, attempted: status === 'paid', currency: 'usd',
      get amount_remaining() { return this.amount_due - this.amount_paid },
      amount_paid: status === 'paid' ? lines.reduce((sum, [, cents]) => sum + cents, 0) : 0, amount_due: lines.reduce((sum, [, cents]) => sum + cents, 0),
      hosted_invoice_url: `http://localhost:${port}/bill/${id}`, parent: { subscription_details: { subscription: subscription.id } },
      lines: { object: 'list', data: lines.map(([priceId, amount, proration = false]) => ({ amount, description: `1 × ${nameOf(priceId)}`, parent: { subscription_item_details: { proration } }, period: { start: created }, pricing: { price_details: { price: priceId } } })) },
    }
    invoices.push(made)
    return made
  }
  const subscriptions = new Map()
  /** Something paid once: a pack of views, or Pro for life. */
  const paidOnce = (customer, description, cents, at) => {
    const bill = invoice({ id: null, customer }, 'manual', [['price_topup', cents]], 'paid', at)
    bill.lines.data[0].description = description
  }
  const schedules = new Map()
  /** A smaller plan, or paying by the month, from the end of what was paid for. */
  const schedule = (subscription, next) => {
    const item = subscription.items.data[0]
    subscription.schedule = newId('sub_sched')
    schedules.set(subscription.schedule, { id: subscription.schedule, object: 'subscription_schedule', status: 'active', subscription: subscription.id, phases: [
      { start_date: subscription.billing_cycle_anchor, end_date: item.current_period_end, items: [{ price: item.price }] },
      { start_date: item.current_period_end, end_date: item.current_period_end + 1, items: [{ price: next }] },
    ] })
  }
  const cards = new Map()
  const cardFor = (customer) => cards.get(customer) ?? { id: 'pm_visa', object: 'payment_method', type: 'card', card: { brand: 'visa', last4: '4242', exp_month: 8, exp_year: new Date().getUTCFullYear() + 2 } }
  const subscribe = (priceId, metadata, id = newId('sub'), ends = renewal(Date.now(), priceById(priceId).recurring.interval), starts = Date.now(), { customer = newId('cus'), off = 0 } = {}) => {
    const subscription = {
      id, object: 'subscription', status: 'active', customer, schedule: null, off, discounts: off ? ['di_loyalty'] : [], cancel_at_period_end: false, cancel_at: null, metadata, billing_cycle_anchor: Math.floor(starts / 1000),
      items: { data: [{ id: newId('si'), price: priceById(priceId), current_period_end: Math.floor(ends / 1000) }] },
    }
    subscriptions.set(id, subscription)
    const { interval } = priceById(priceId).recurring
    // Every bill since the first one.
    for (let n = 0, at = starts; at <= Date.now() && at < ends; at = renewal(starts, interval, ++n)) invoice(subscription, n ? 'subscription_cycle' : 'subscription_create', [[priceId, priceById(priceId).unit_amount - off]], 'paid', at)
    return subscription
  }
  // Accounts that already pay have a subscription here too.
  for (const user of tables.User) {
    const bought = Date.parse(user.upgradedAt ?? user.createdAt)
    if (user.stripeCustomerId && user.stripePaymentIntentId) paidOnce(user.stripeCustomerId, 'Cookie Banner Pro — Lifetime', 9900, bought - (user.stripeSubscriptionId ? 90 * 86_400_000 : 0))
    if (user.stripeCustomerId && user.subscriptionStatus === 'canceled') invoice({ id: 'sub_gone', customer: user.stripeCustomerId }, 'subscription_create', [['price_pro_annual', 9900]], 'paid', Date.now() - 371 * 86_400_000)
    for (const pack of tables.view_topups.filter((t) => t.account_id === user.id && user.stripeCustomerId)) paidOnce(user.stripeCustomerId, nameOf('price_topup'), pack.amount_cents, Date.parse(pack.created_at))
    if (!user.stripeSubscriptionId) continue
    const cancelTo = user.stripePaymentIntentId ? 'pro_lifetime' : 'free'
    const starts = Date.parse(user.upgradedAt)
    const interval = user.billingCycle === 'monthly' ? 'month' : 'year'
    let ends = user.subscriptionEndsAt ? Date.parse(user.subscriptionEndsAt) : renewal(starts, interval)
    for (let n = 2; ends < Date.now(); n++) ends = renewal(starts, interval, n)
    const subscription = subscribe(`price_${user.planTier}${interval === 'month' ? '_monthly' : ''}`, { cancelTo }, user.stripeSubscriptionId, ends, starts, {
      customer: user.stripeCustomerId, off: user.planTier === 'pro_annual' && user.stripePaymentIntentId ? LOYALTY_OFF : 0,
    })
    if (user.subscriptionStatus === 'ending') cancel(subscription, true)
    if (user.subscriptionStatus === 'past_due') {
      // The newest renewal wasn't paid: the card had run out.
      const last = invoices.findLast((i) => i.subscription === subscription.id)
      Object.assign(last, { status: 'open', attempted: true, amount_paid: 0 })
      subscription.status = 'past_due'
      cards.set(user.stripeCustomerId, { ...cardFor(), id: 'pm_old', card: { brand: 'mastercard', last4: '4444', exp_month: 1, exp_year: new Date().getUTCFullYear() } })
    }
    const waits = waiting.find((w) => w.id === user.id)
    if (waits) schedule(subscription, priceById(waits.price))
  }

  function cancel(subscription, yes) {
    subscription.cancel_at_period_end = yes
    subscription.cancel_at = yes ? subscription.items.data[0].current_period_end : null
  }

  /** Stripe's billing page, cut down to cancelling. "End it today" stands in for the year or month running out. */
  async function portal(request, url, html) {
    const user = tables.User.find((u) => u.stripeCustomerId === url.searchParams.get('customer'))
    const subscription = subscriptions.get(user?.stripeSubscriptionId)
    if (!subscription || subscription.status === 'canceled') return html(portalPage('No paid plan here.', ''))
    if (request.method === 'POST') {
      const what = url.searchParams.get('do')
      if (what === 'end') {
        subscription.status = 'canceled'
        await send('customer.subscription.deleted', subscription)
        return html(portalPage('The plan has ended.', ''))
      }
      cancel(subscription, what === 'cancel')
      await send('customer.subscription.updated', subscription)
    }
    const ends = new Date(subscription.items.data[0].current_period_end * 1000).toDateString()
    const button = (what, label) => `<form method="post" action="?customer=${user.stripeCustomerId}&do=${what}"><button>${label}</button></form>`
    const cancelled = subscription.cancel_at !== null
    return html(portalPage(cancelled ? `Cancelled. Runs until ${ends}.` : `Renews on ${ends}.`, `${cancelled ? button('resume', 'Turn it back on') : button('cancel', 'Cancel the plan')}${button('end', `End it today (as if the ${subscription.items.data[0].price.recurring.interval} ran out)`)}`))
  }
  const portalPage = (line, buttons) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Demo billing page</title>${style}
<p>Demo billing page. The real one is Stripe's, with receipts and the card too.</p><h1>Your plan</h1><p>${line}</p>${buttons}<p><a href="http://localhost:${app}/dashboard/usage">Back to usage</a></p></html>`

  async function send(type, object) {
    const payload = JSON.stringify({ id: newId('evt'), object: 'event', created: Math.floor(Date.now() / 1000), type, data: { object } })
    const time = Math.floor(Date.now() / 1000)
    const signature = createHmac('sha256', secret).update(`${time}.${payload}`).digest('hex')
    const answer = await fetch(`http://localhost:${app}/api/stripe/webhook`, { method: 'POST', body: payload, headers: { 'stripe-signature': `t=${time},v1=${signature}` } })
    if (!answer.ok) console.error(`Demo payment event ${type} answered ${answer.status}`)
  }
  /** Stripe's events take a moment too. */
  const sendSoon = (type, object) => setTimeout(() => send(type, object).catch(console.error), 1500)

  /** The money for a bill arrived. Stripe tells about the payment and about the plan, in no fixed order. */
  function settle(bill, wait = 0) {
    const subscription = subscriptions.get(bill.subscription)
    setTimeout(() => {
      Object.assign(bill, { status: 'paid', attempted: true, amount_paid: bill.amount_due })
      subscription.status = 'active'
      sendSoon('invoice.paid', bill)
      sendSoon('customer.subscription.updated', subscription)
    }, wait)
  }

  /** The plan at Stripe changes at once; the bill for it is paid now, in a while, or not. */
  function change(session, how) {
    const subscription = subscriptions.get(session.change.subscription)
    if (session.change.later) return schedule(subscription, session.change.price)
    const item = subscription.items.data[0]
    const { price: next, back, restarts } = session.change
    const bill = invoice(subscription, 'subscription_update', [[item.price.id, -back, true], [next.id, session.amount_total + back, !restarts]], 'open')
    item.price = next
    if (restarts) {
      // From monthly to yearly: a whole new year from today.
      subscription.billing_cycle_anchor = Math.floor(Date.now() / 1000)
      item.current_period_end = Math.floor(renewal(Date.now(), next.recurring.interval) / 1000)
    }
    if (how === 'fail') {
      Object.assign(bill, { attempted: true })
      subscription.status = 'past_due'
    }
    sendSoon('customer.subscription.updated', subscription)
    if (how !== 'fail') settle(bill, how === 'slow' ? 20_000 : 0)
  }

  /** Marks a session as paid and says where the buyer goes next. */
  function pay(session, how) {
    if (session.payment_status === 'paid') return session.success_url
    session.payment_status = 'paid'
    if (session.act) {
      session.act()
      return session.success_url
    }
    if (session.change) {
      change(session, how)
      return session.success_url
    }
    if (session.mode === 'subscription') session.subscription = subscribe(session.priceId, session.metadata, undefined, undefined, undefined, { customer: session.customer, off: session.off }).id
    else {
      session.payment_intent = newId('pi')
      paidOnce(session.customer, session.name, session.amount_total, Date.now())
    }
    sendSoon('checkout.session.completed', session)
    return session.success_url.replace('{CHECKOUT_SESSION_ID}', session.id)
  }

  const billPage = (bill) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Demo bill</title>${style}
<p>Demo bill. The real one is Stripe's.</p><h1>${bill.status === 'paid' ? 'Paid' : `${dollars(bill.amount_due)} to pay`}</h1>${bill.status === 'paid' ? '<p>You can close this tab.</p>' : '<form method="post"><button>Pay with another card (pretend)</button></form>'}</html>`

  function startCheckout(form) {
    const item = Object.values(form.line_items)[0]
    const chosen = priceById(item.price)
    return {
      id: newId('cs_test'), object: 'checkout.session', mode: form.mode, metadata: form.metadata, priceId: chosen.id, currency: 'usd', payment_status: 'unpaid',
      customer: form.customer || newId('cus'), amount_total: chosen.unit_amount * Number(item.quantity) - (form.discounts ? LOYALTY_OFF : 0),
      success_url: form.success_url, cancel_url: form.cancel_url, name: nameOf(chosen.id), off: form.discounts ? LOYALTY_OFF : 0,
      line: chosen.recurring ? `Billed once a ${chosen.recurring.interval}.` : `${Number(form.metadata.views).toLocaleString('en-US')} views, one payment.`,
    }
  }

  function startChange(form) {
    const { subscription, items } = form.flow_data.subscription_update_confirm
    const next = priceById(Object.values(items)[0].price)
    const { price: now, current_period_end: ends } = subscriptions.get(subscription).items.data[0]
    const had = now.recurring.interval
    const later = next.recurring.interval === had ? next.unit_amount < now.unit_amount : had === 'year'
    if (later) {
      return {
        id: newId('bps'), change: { subscription, price: next, later }, name: nameOf(next.id), amount_total: 0,
        line: `Starts on ${new Date(ends * 1000).toDateString()}, at ${dollars(next.unit_amount)} a ${next.recurring.interval}. Nothing to pay today.`,
        success_url: form.flow_data.after_completion.redirect.return_url, cancel_url: form.return_url,
      }
    }
    const restarts = had !== next.recurring.interval
    const left = Math.min(1, Math.max(0, (ends * 1000 - Date.now()) / ((had === 'month' ? 30 : 365) * 86_400_000)))
    const back = Math.round(now.unit_amount * left)
    return {
      id: newId('bps'), change: { subscription, price: next, back, restarts }, name: nameOf(next.id),
      amount_total: (restarts ? next.unit_amount : Math.round(next.unit_amount * left)) - back,
      line: restarts
        ? `You have ${nameOf(now.id)}, paid by the month. This is a whole year from today, less ${dollars(back)} for the rest of your month.`
        : `You have ${nameOf(now.id)}. This is the difference for the rest of your ${had}, ${Math.round(left * 100)}% of it.`,
      success_url: form.flow_data.after_completion.redirect.return_url, cancel_url: form.return_url,
    }
  }

  /** One step of the billing page: another card, or cancelling. */
  function startStep(form) {
    const { type, after_completion } = form.flow_data
    const common = { id: newId('bps'), success_url: after_completion.redirect.return_url, cancel_url: form.return_url }
    if (type === 'payment_method_update') {
      return { ...common, name: 'Change your card', line: 'The real page asks for the new card here.', button: 'Use another card, ending in 5556 (pretend)', act: () => {
        cards.set(`${form.customer}/default`, { id: 'pm_new', object: 'payment_method', type: 'card', card: { brand: 'visa', last4: '5556', exp_month: 11, exp_year: new Date().getUTCFullYear() + 4 } })
      } }
    }
    const subscription = subscriptions.get(form.flow_data.subscription_cancel.subscription)
    const ends = new Date(subscription.items.data[0].current_period_end * 1000).toDateString()
    return { ...common, name: 'Cancel your plan', line: `It stays until ${ends}.`, button: 'Cancel the plan (pretend)', act: () => {
      cancel(subscription, true)
      sendSoon('customer.subscription.updated', subscription)
    } }
  }

  /** What the next bill of a subscription will be. */
  function preview({ subscription: id, schedule }) {
    const subscription = subscriptions.get(id ?? schedules.get(schedule).subscription)
    const { price: now } = subscription.items.data[0]
    const next = schedules.get(subscription.schedule)?.phases[1].items[0].price ?? now
    const total = next.unit_amount - subscription.off
    return { object: 'invoice', currency: 'usd', total, total_excluding_tax: total, amount_due: total, lines: { data: [{ amount: next.unit_amount, parent: { subscription_item_details: { proration: false } }, pricing: { price_details: { price: next.id } } }] } }
  }

  const expanded = (subscription) => subscription && {
    ...subscription, default_payment_method: cardFor(subscription.customer),
    customer: { id: subscription.customer, object: 'customer', invoice_settings: { default_payment_method: cards.get(`${subscription.customer}/default`) ?? null } },
  }
  function updateSubscription(subscription, form) {
    if (form.default_payment_method) cards.set(subscription.customer, cards.get(`${subscription.customer}/default`))
    if (form.cancel_at_period_end === 'false' || form.cancel_at === '') {
      cancel(subscription, false)
      sendSoon('customer.subscription.updated', subscription)
    }
    return subscription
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

    if (url.pathname === '/portal/reach') {
      down = url.searchParams.get('stripe') === 'down'
      response.writeHead(302, { Location: '/' })
      return response.end()
    }
    if (down && url.pathname.startsWith('/v1/')) return request.socket.destroy()
    if (url.pathname === '/portal') return portal(request, url, html)
    if (url.pathname.startsWith('/pay/')) {
      const session = sessions.get(url.pathname.slice(5))
      if (!session) return html('This demo payment is gone. Start again.', 404)
      if (request.method !== 'POST') return html(page(session))
      response.writeHead(303, { Location: pay(session, url.searchParams.get('how')) })
      return response.end()
    }

    if (url.pathname.startsWith('/bill/')) {
      const bill = invoices.find((i) => i.id === url.pathname.slice(6))
      if (!bill) return html('This demo bill is gone.', 404)
      if (request.method === 'POST' && bill.status !== 'paid') {
        settle(bill)
        return html(billPage({ ...bill, status: 'paid' }))
      }
      return html(billPage(bill))
    }

    const [, , kind, one, two] = url.pathname.split('/')
    const creating = request.method === 'POST'
    if (kind === 'prices') return one ? found(priceById(one)) : json({ object: 'list', data: prices.filter((p) => p.lookup_key === url.searchParams.get('lookup_keys[0]')) })
    if (kind === 'coupons') return json({ id: one, valid: true, amount_off: LOYALTY_OFF, percent_off: null, currency: 'usd', duration: 'forever' })
    if (kind === 'subscriptions') {
      const subscription = subscriptions.get(one)
      // The webhook asks for it as it is, the billing page with the card and the customer in it.
      return found(creating ? updateSubscription(subscription, parseForm(body)) : [...url.searchParams.keys()].some((k) => k.startsWith('expand')) ? expanded(subscription) : subscription)
    }
    if (kind === 'subscription_schedules') {
      const plan = schedules.get(one)
      if (two === 'release') {
        subscriptions.get(plan.subscription).schedule = null
        schedules.delete(one)
      }
      return found(plan)
    }
    if (kind === 'invoices' && one === 'create_preview') return json(preview(parseForm(body)))
    if (kind === 'invoices') {
      const wants = ['subscription', 'customer', 'status'].filter((k) => url.searchParams.has(k))
      return json({ object: 'list', has_more: false, data: invoices.filter((i) => wants.every((k) => i[k] === url.searchParams.get(k))).sort((a, b) => a.created - b.created).reverse() })
    }
    if (kind === 'checkout') return creating ? open(startCheckout(parseForm(body))) : found(sessions.get(two))
    if (kind === 'billing_portal' && one === 'configurations') return json({ object: 'list', data: [{ id: 'bpc_demo', is_default: true, metadata: {}, features: {
      payment_method_update: { enabled: true }, subscription_cancel: { enabled: true, mode: 'at_period_end' },
      subscription_update: { enabled: true, proration_behavior: 'always_invoice', schedule_at_period_end: { conditions: [{ type: 'decreasing_item_amount' }, { type: 'shortening_interval' }] } },
    } }] })
    if (kind === 'billing_portal') {
      const form = parseForm(body)
      return form.flow_data ? open(form.flow_data.subscription_update_confirm ? startChange(form) : startStep(form)) : json({ id: newId('bps'), url: `${base}/portal?customer=${form.customer}` })
    }
    return found(null)
  }
}
