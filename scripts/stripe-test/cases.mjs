/** Every payment we promise something about, against Stripe's test mode. Run by run.mjs. */
import { DAY, wait } from './world.mjs'

const VIEWS = { starter: 10_000, pro_annual: 250_000, business: 1_000_000, business_max: 6_000_000 }
const USD = { starter: { year: 49, month: 6 }, pro_annual: { year: 99, month: 12 }, business: { year: 199, month: 24 }, business_max: { year: 325, month: 39 } }
const cycle = { year: 'annual', month: 'monthly' }
const total = (plan, period) => VIEWS[plan] * (period === 'year' ? 12 : 1)
const day = (ms) => new Date(ms).toISOString().slice(0, 10)
/** The same time `n` months later, or the last day of a shorter month, like Stripe. */
export function later(ms, n) {
  const from = new Date(ms)
  const month = from.getUTCMonth() + n
  const last = new Date(Date.UTC(from.getUTCFullYear(), month + 1, 0)).getUTCDate()
  return new Date(from).setUTCFullYear(from.getUTCFullYear(), month, Math.min(from.getUTCDate(), last))
}
const next = (ms, period) => later(ms, period === 'year' ? 12 : 1)

export function casesFor(w) {
  const has = async (a) => { const u = await w.user(a); return [u.planTier, u.billingCycle, u.subscriptionStatus] }
  const hasPlan = (a, plan, period) => w.until(`${a.name} on ${plan} by the ${period}`, async () => { const u = await w.user(a); return u.planTier === plan && (!period || u.billingCycle === cycle[period]) })
  const sum = async (a) => (await w.usage(a)).limit?.included ?? null
  const ends = async (a) => { const e = (await w.user(a)).subscriptionEndsAt; return e && day(Date.parse(e)) }
  const buy = async (a, plan, period) => { const r = await w.payFast(a, { plan, period }); await hasPlan(a, plan, period); return r }
  /** On Stripe's page, with a card, like a person. */
  const buyByHand = async (a, plan, period, options) => { const r = await w.pay(a, { plan, period }, options); await hasPlan(a, plan, period); return r }
  const paidOf = async (a) => (await w.rest(`Payment?userId=eq.${a.id}`)).map((p) => [p.paymentType, p.amount, p.status])
  /** Plan, period, total, renewal date, and what Stripe has charged. */
  const all = async (c, a, plan, period, bills, { status = 'active', renews, views } = {}) => {
    c.check('plan', await has(a), [plan, cycle[period], status])
    c.check('views in total', await sum(a), views ?? total(plan, period))
    if (renews) c.check('renews on', await ends(a), day(renews))
    c.check('money at Stripe', await w.bills(a), bills)
    c.note('usage page', await w.text(a, '/dashboard/usage'))
  }
  const first = (plan, period) => ['subscription_create', 'paid', USD[plan][period] * 100, USD[plan][period] * 100]

  const cases = {}
  // ── Buying ──
  for (const plan of Object.keys(USD)) for (const period of ['year', 'month']) {
    cases[`buy ${plan} by the ${period}`] = async (c) => {
      const a = await w.account(`buy-${plan}-${period}`)
      const { said, total: shown } = await buyByHand(a, plan, period)
      c.note('Stripe showed', shown)
      c.note('success page', said)
      await all(c, a, plan, period, [first(plan, period)], { renews: next(w.now(), period) })
      c.check('payment noted', await paidOf(a), [['subscription', USD[plan][period] * 100, 'succeeded']])
    }
  }
  for (const [what, purchase, cents] of [['a plan', { plan: 'starter', period: 'month' }, 600], ['a $5 pack', { topups: 1 }, 500]]) {
    cases[`a Canadian buys ${what} and sees the US dollar price`] = async (c) => {
      const a = await w.account(`canada-${cents}`, { country: 'CA' })
      const { total: shown, offered, said } = await w.pay(a, purchase)
      c.check('Stripe showed', shown.replace(/\s/g, ''), `$${cents / 100}.00`)
      c.check('no other currency offered', /CA\$|CAD|conversion/i.test(offered), false)
      c.note('success page', said)
      await w.quiet()
      const [charge] = (await w.stripe.charges.list({ customer: (await w.user(a)).stripeCustomerId })).data
      c.check('charged', [charge.amount, charge.currency, charge.presentment_details ?? null], [cents, 'usd', null])
    }
  }
  cases['a declined card buys nothing'] = async (c) => {
    const a = await w.account('declined')
    const { said } = await w.pay(a, { plan: 'pro_annual', period: 'month' }, { card: '4000000000000002', expect: 'error' })
    c.note('Stripe said', said)
    await w.quiet()
    c.check('still free', (await w.user(a)).planTier, 'free')
  }

  // ── The $5 pack ──
  for (const [plan, views] of [['free', 10_000], ['starter', 25_000], ['pro_annual', 100_000]]) {
    cases[`$5 pack on ${plan}, refunded in part and in full`] = async (c) => {
      const a = await w.account(`pack-${plan}`)
      if (plan !== 'free') await buy(a, plan, 'year')
      const { said } = await w.pay(a, { topups: 1 })
      c.note('success page', said)
      const balance = async () => (await w.rows('view_accounts', a))[0]?.topup_balance
      await w.until('the pack', async () => (await balance()) === views)
      const [topup] = await w.rows('view_topups', a)
      c.check('paid', topup.amount_cents, 500)
      c.check('one customer at Stripe', (await w.stripe.customers.list({ email: a.email })).data.length, 1)
      const payment = topup.stripe_payment_intent_id
      await w.stripe.refunds.create({ payment_intent: payment, amount: 200 })
      await w.until('part of it back', async () => (await balance()) === views * 0.6)
      await w.stripe.refunds.create({ payment_intent: payment })
      await w.until('all of it back', async () => (await balance()) === 0)
      c.check('plan stays', (await w.user(a)).planTier, plan)
      c.note('usage page', await w.text(a, '/dashboard/usage'))
    }
  }

  // ── Refunding a plan ──
  for (const period of ['year', 'month']) {
    cases[`refund a plan by the ${period}, then cancel it`] = async (c) => {
      const a = await w.account(`refund-${period}`)
      await buy(a, 'pro_annual', period)
      const [invoice] = await w.invoices(a)
      await w.stripe.refunds.create({ payment_intent: await w.paymentOf(invoice.id) })
      await w.until('Free', async () => (await w.user(a)).planTier === 'free')
      c.check('still running at Stripe, so a person has to cancel it', (await w.subscription(a)).status, 'active')
      c.check('payment noted as refunded', await paidOf(a), [['subscription', USD.pro_annual[period] * 100, 'refunded']])
      await w.stripe.subscriptions.cancel((await w.user(a)).stripeSubscriptionId)
      await w.quiet()
      c.check('stays on Free', (await w.user(a)).planTier, 'free')
      c.check('views', await sum(a), 1000)
      c.note('usage page', await w.text(a, '/dashboard/usage'))
      await buy(a, 'starter', period)
      c.check('can buy again', await sum(a), total('starter', period))
    }
  }

  cases['refund a yearly plan that was moved up: both payments, then cancel it'] = async (c) => {
    const a = await w.account('refund-up')
    await buy(a, 'pro_annual', 'year')
    await w.change(a, { plan: 'business', period: 'year' })
    await hasPlan(a, 'business', 'year')
    await w.quiet()
    const paid = (await w.invoices(a)).map((i) => [i.id, i.amount_paid])
    c.check('paid in all', paid.reduce((sum, [, cents]) => sum + cents, 0), 19900)
    for (const [id] of paid) await w.stripe.refunds.create({ payment_intent: await w.paymentOf(id) })
    await w.until('Free', async () => (await w.user(a)).planTier === 'free')
    await w.stripe.subscriptions.cancel((await w.user(a)).stripeSubscriptionId)
    await w.quiet()
    c.check('Free, nothing kept', [await has(a), await sum(a)], [['free', null, 'canceled'], 1000])
    c.check('all payments marked', (await paidOf(a)).map((p) => p[2]), ['refunded', 'refunded'])
    c.check('credit left at Stripe', (await w.stripe.customers.retrieve((await w.user(a)).stripeCustomerId)).balance, 0)
  }

  // ── Moving up, the same day and later ──
  for (const period of ['year', 'month']) {
    cases[`move up by the ${period}, partway`] = async (c) => {
      const a = await w.account(`up-${period}`, { clock: true })
      const start = w.now()
      await buy(a, 'starter', period)
      await w.at(start + (period === 'year' ? 100 : 10) * DAY, a)
      const { shown, said } = await w.change(a, { plan: 'business', period })
      c.note('Stripe showed', shown)
      c.note('page after it', said)
      await hasPlan(a, 'business', period)
      const [bill] = await w.invoices(a)
      const end = next(start, period)
      const share = (end - w.now()) / (end - start)
      const exact = (USD.business[period] - USD.starter[period]) * 100 * share
      c.check('charged the difference, to a few cents', [bill.billing_reason, bill.status, Math.abs(bill.amount_paid - exact) < 5], ['subscription_update', 'paid', true])
      c.note('difference in cents', [bill.amount_paid, exact])
      c.note('lines', bill.lines.data.map((l) => [l.amount, l.parent?.subscription_item_details?.proration, l.description]))
      const days = Math.round((end - start) / DAY)
      const left = Math.round((Date.parse(day(end)) - Date.parse(day(w.now()))) / DAY)
      c.check('views', await sum(a), total('starter', period) + Math.round(((total('business', period) - total('starter', period)) * left) / days))
      c.check('renews on the same day', await ends(a), day(end))
      c.note('usage page', await w.text(a, '/dashboard/usage'))
      await w.at(end + 3 * 3_600_000, a)
      await w.until('the renewal', async () => (await w.bills(a)).at(-1)[0] === 'subscription_cycle' && (await w.bills(a)).at(-1)[1] === 'paid', 90)
      await w.quiet()
      c.check('renewed at the new price', (await w.bills(a)).at(-1), ['subscription_cycle', 'paid', USD.business[period] * 100, USD.business[period] * 100])
      c.check('full total', await sum(a), total('business', period))
      c.check('next renewal', await ends(a), day(period === 'year' ? later(start, 24) : later(start, 2)))
    }
    cases[`move up by the ${period} with a card that fails, then pay`] = async (c) => {
      const a = await w.account(`upfail-${period}`)
      await buy(a, 'pro_annual', period)
      await w.useCard(a, 'pm_card_chargeCustomerFail')
      const { shown, said, back } = await w.change(a, { plan: 'business', period })
      c.note('Stripe showed', shown)
      c.note('after confirming', [back, said])
      await w.quiet()
      const subscription = await w.subscription(a)
      c.note('at Stripe', [subscription.status, subscription.items.data[0].price.lookup_key, Boolean(subscription.pending_update)])
      c.note('bills', await w.bills(a))
      c.check('still on Pro', [(await w.user(a)).planTier, await sum(a)], ['pro_annual', total('pro_annual', period)])
      c.note('usage page', await w.text(a, '/dashboard/usage'))
      const asked = await w.ask(a, '/api/upgrade/change?plan=business' + (period === 'month' ? '&period=month' : ''))
      c.note('our page knows', asked)
      const second = await w.ask(a, '/api/upgrade/checkout', { plan: 'business', period })
      c.note('pressing it again', [second.status, second.error, second.url?.slice(0, 40)])
      const [bill] = await w.invoices(a)
      await w.useCard(a, 'pm_card_visa')
      if (bill.status === 'open') {
        await w.stripe.invoices.pay(bill.id)
        await hasPlan(a, 'business', period)
        await w.quiet()
        c.check('active again', await has(a), ['business', cycle[period], 'active'])
        c.check('nothing left to pay', (await w.usage(a)).paymentDue, false)
      } else {
        const retry = await w.change(a, { plan: 'business', period })
        c.note('with another card', retry.said)
        await hasPlan(a, 'business', period)
      }
      c.note('bills after', await w.bills(a))
    }
  }

  for (const [name, wants] of [['a bigger plan', { plan: 'business', period: 'month' }], ['the yearly plan', { plan: 'pro_annual', period: 'year' }]]) {
    cases[`${name} with a card that fails, never paid`] = async (c) => {
      const a = await w.account(`unpaid-${wants.plan}`, { clock: true })
      const start = w.now()
      await buy(a, 'pro_annual', 'month')
      await w.useCard(a, 'pm_card_chargeCustomerFail')
      c.note('after confirming', (await w.change(a, wants)).said)
      const look = async () => { const s = await w.subscription(a); return [s.status, s.items.data[0].price.lookup_key ?? 'pro yearly', Boolean(s.pending_update), await w.bills(a)] }
      c.note('at Stripe, same day', await look())
      await w.at(start + 2 * DAY, a)
      c.note('at Stripe, two days later', await look())
      c.check('still on monthly Pro', [await has(a), await sum(a)], [['pro_annual', 'monthly', 'active'], 250_000])
      c.note('asking for the same plan', await w.ask(a, '/api/upgrade/checkout', wants).then((r) => [r.status, r.error, r.url?.slice(0, 40)]))
      c.note('asking for another plan', await w.ask(a, '/api/upgrade/checkout', { plan: 'business_max', period: 'month' }).then((r) => [r.status, r.error, r.url?.slice(0, 40)]))
      await w.useCard(a, 'pm_card_visa')
      await w.at(later(start, 1) + 3 * 3_600_000, a)
      await w.until('the renewal', async () => (await w.bills(a)).at(-1)[0] === 'subscription_cycle' && (await w.bills(a)).at(-1)[1] === 'paid', 90)
      await w.quiet()
      c.check('renewed on monthly Pro', [(await w.bills(a)).at(-1), await has(a), await sum(a), await ends(a)], [['subscription_cycle', 'paid', 1200, 1200], ['pro_annual', 'monthly', 'active'], 250_000, day(later(start, 2))])
      const { said } = await w.change(a, wants)
      c.note('trying again a month later', said)
      await hasPlan(a, wants.plan, wants.period)
    }
  }

  // ── Another way of paying ──
  for (const plan of ['starter', 'pro_annual']) {
    cases[`monthly starter to yearly ${plan}, partway`] = async (c) => {
      const a = await w.account(`toyear-${plan}`, { clock: true })
      const start = w.now()
      await buy(a, 'starter', 'month')
      await w.at(start + 10 * DAY, a)
      const { shown, said } = await w.change(a, { plan, period: 'year' })
      const moved = w.now()
      c.note('Stripe showed', shown)
      c.note('page after it', said)
      await hasPlan(a, plan, 'year')
      const [bill] = await w.invoices(a)
      const lines = bill.lines.data.map((l) => [l.amount > 0, l.parent?.subscription_item_details?.proration])
      c.note('lines', bill.lines.data.map((l) => [l.amount, l.parent?.subscription_item_details?.proration, l.description, day(l.period.start * 1000), day(l.period.end * 1000)]))
      c.check('the year is a whole one, not a part', lines.some(([charges, part]) => charges && part === false), true)
      const end = later(start, 1)
      const exact = USD[plan].year * 100 - 600 * ((end - moved) / (end - start))
      c.check('billed at once, less the rest of the month', [bill.billing_reason, bill.status, Math.abs(bill.amount_paid - exact) < 5], ['subscription_update', 'paid', true])
      c.check('year starts that day', [await ends(a), await sum(a)], [day(later(moved, 12)), total(plan, 'year')])
      c.note('usage page', await w.text(a, '/dashboard/usage'))
    }
  }
  cases['monthly to yearly with a card that fails, then pay'] = async (c) => {
    const a = await w.account('toyear-fail')
    await buy(a, 'pro_annual', 'month')
    await w.useCard(a, 'pm_card_chargeCustomerFail')
    const { said, back } = await w.change(a, { plan: 'pro_annual', period: 'year' })
    c.note('after confirming', [back, said])
    await w.quiet()
    c.note('at Stripe', [(await w.subscription(a)).status, (await w.subscription(a)).items.data[0].price.recurring.interval, await w.bills(a)])
    c.check('still by the month', [(await w.user(a)).billingCycle, await sum(a)], ['monthly', 250_000])
    c.note('usage page', await w.text(a, '/dashboard/usage'))
    await w.useCard(a, 'pm_card_visa')
    const [bill] = await w.invoices(a)
    if (bill.status === 'open') await w.stripe.invoices.pay(bill.id)
    else await w.change(a, { plan: 'pro_annual', period: 'year' })
    await hasPlan(a, 'pro_annual', 'year')
    await w.quiet()
    c.check('a year from today', [await ends(a), await sum(a), (await w.user(a)).subscriptionStatus], [day(later(w.now(), 12)), 3_000_000, 'active'])
    c.note('bills', await w.bills(a))
  }
  const waitsForTheEnd = (name, from, to) => {
    const monthly = from[1] !== to[1]
    cases[name] = async (c) => {
      const a = await w.account(name.replace(/\W+/g, '-'), { clock: true })
      const start = w.now()
      await buy(a, ...from)
      if (monthly) {
        const { shown, said } = await w.billing(a, ['Pay by the month'])
        c.note('Stripe showed', shown)
        c.check('page after it', said, 'Done. Nothing was charged today.')
      } else {
        const { shown, said } = await w.change(a, { plan: to[0], period: to[1] })
        c.note('Stripe showed', shown)
        c.note('page after it', said)
      }
      await w.quiet()
      const end = next(start, from[1])
      await all(c, a, ...from, [first(...from)], { renews: end })
      const { plan } = await w.ask(a, '/api/account/billing')
      c.check('billing page knows what waits', plan.waiting, { offer: { plan: to[0], period: to[1] }, on: day(end) })
      c.check('next charge is the new price', plan.next, { cents: USD[to[0]][to[1]] * 100, currency: 'usd', on: day(end), why: null })
      c.note('billing page, waiting', (await w.billing(a)).after)
      const up = await w.ask(a, '/api/upgrade/checkout', { plan: 'business_max', period: from[1] })
      c.check('moving up while it waits', [up.status, up.error], [400, 'Another change to your plan is already waiting. Call that off in Billing and try again.'])
      const stop = await w.ask(a, '/api/account/billing', { step: 'cancel' })
      c.check('cancelling while it waits', stop.status, 409)
      await w.at(end + 3 * 3_600_000, a)
      await hasPlan(a, ...to)
      await w.quiet()
      const price = USD[to[0]][to[1]] * 100
      // Stripe calls the first bill for another period a change, not a renewal.
      await all(c, a, ...to, [first(...from), [monthly ? 'subscription_update' : 'subscription_cycle', 'paid', price, price]], { renews: next(end, to[1]) })
      const periods = (await w.rows('view_periods', a)).filter((p) => p.kind === 'year').map((p) => [p.starts_on, p.ends_on, p.allowance])
      c.check('the first period keeps its views, the next has the new ones', periods, [[day(start), day(end), total(...from)], [day(end), day(next(end, to[1])), total(...to)]])
      const { plan: now } = await w.ask(a, '/api/account/billing')
      c.check('nothing waits any more', [now.offer, now.waiting, now.ends], [{ plan: to[0], period: to[1] }, null, null])
      c.note('schedule still on it', Boolean((await w.subscription(a)).schedule))
      const gone = await w.billing(a, ['Cancel plan', 'Go on to cancel'])
      c.check('can cancel after it', gone.said, 'Your plan is cancelled.')
      c.check('ends when what was paid for ends', (await w.ask(a, '/api/account/billing')).plan.ends, day(next(end, to[1])))
      await w.at(next(end, to[1]) + 3 * 3_600_000, a)
      await w.until('Free', async () => (await w.user(a)).planTier === 'free', 90)
      c.check('no bill after that', (await w.bills(a)).length, 2)
    }
  }
  waitsForTheEnd('yearly to monthly waits for the end of the year', ['pro_annual', 'year'], ['pro_annual', 'month'])
  waitsForTheEnd('move down by the year waits for the end', ['business', 'year'], ['starter', 'year'])
  waitsForTheEnd('move down by the month waits for the end', ['business', 'month'], ['pro_annual', 'month'])
  cases['smaller and by the month at once is not offered'] = async (c) => {
    const a = await w.account('both')
    await buy(a, 'business', 'year')
    const r = await w.ask(a, '/api/upgrade/checkout', { plan: 'starter', period: 'month' })
    c.check('answer', [r.status, r.error], [400, 'Change the plan first, and how you pay after that.'])
  }

  for (const [name, from, to, button] of [
    ['move down by the month, called off', ['business', 'month'], ['starter', 'month'], 'Stay on Business, 1 million views'],
    ['yearly to monthly, called off', ['pro_annual', 'year'], ['pro_annual', 'month'], 'Keep paying by the year'],
  ]) {
    cases[name] = async (c) => {
      const a = await w.account(name.replace(/\W+/g, '-'), { clock: true })
      const start = w.now()
      await buy(a, ...from)
      await w.change(a, { plan: to[0], period: to[1] })
      const { before, said, after } = await w.billing(a, [button])
      c.note('page before', before)
      c.check('page says', said, 'Done. Nothing changes.')
      c.note('page after', after)
      c.check('no schedule any more', (await w.subscription(a)).schedule, null)
      const end = next(start, from[1])
      await w.at(end + 3 * 3_600_000, a)
      await w.until('the renewal', async () => (await w.bills(a)).length === 2 && (await w.bills(a))[1][1] === 'paid', 90)
      await w.quiet()
      const price = USD[from[0]][from[1]] * 100
      await all(c, a, ...from, [first(...from), ['subscription_cycle', 'paid', price, price]], { renews: next(end, from[1]) })
    }
  }

  for (const period of ['year', 'month']) {
    cases[`move up by the ${period} after calling off a smaller plan`] = async (c) => {
      const a = await w.account(`waiting-${period}`)
      await buy(a, 'pro_annual', period)
      await w.change(a, { plan: 'starter', period })
      const refused = await w.ask(a, '/api/upgrade/checkout', { plan: 'business', period })
      c.check('not while it waits', refused.status, 400)
      c.check('called off', (await w.billing(a, ['Stay on Pro'])).said, 'Done. Nothing changes.')
      const r = await w.change(a, { plan: 'business', period })
      c.note('page after it', r.said)
      await hasPlan(a, 'business', period)
      c.note('bills', await w.bills(a))
    }
  }

  // ── The card ──
  for (const waits of [false, true]) {
    cases[`another card${waits ? ' while a smaller plan waits' : ''}: the next bill is charged to it`] = async (c) => {
      const a = await w.account(`card-${waits}`, { clock: true })
      const start = w.now()
      await buy(a, 'pro_annual', 'month')
      if (waits) await w.change(a, { plan: 'starter', period: 'month' })
      const { shown, said, after, problem } = await w.billing(a, ['Update card'])
      c.note('Stripe showed', shown)
      c.check('page says', [said, problem], ['Done. From now on we charge your Mastercard ending in 4444.', ''])
      c.note('billing page', after)
      c.check('paid with so far', await w.paidWith(a), '4242')
      await w.at(later(start, 1) + 3 * 3_600_000, a)
      await w.until('the renewal', async () => (await w.bills(a)).length === 2 && (await w.bills(a))[1][1] === 'paid', 90)
      await w.quiet()
      c.check('plan and bill', [await has(a), (await w.bills(a))[1][3]], [[waits ? 'starter' : 'pro_annual', 'monthly', 'active'], waits ? 600 : 1200])
      c.check('paid with', await w.paidWith(a), '4444')
      c.check('card on the page', (await w.ask(a, '/api/account/billing')).plan.card.last4, '4444')
      await w.at(later(start, 2) + 3 * 3_600_000, a)
      await w.until('the one after it', async () => (await w.bills(a)).length === 3 && (await w.bills(a))[2][1] === 'paid', 90)
      c.check('paid with, again', await w.paidWith(a), '4444')
    }
  }
  cases['a failed renewal: a new card on our page, and the bill paid on its own page'] = async (c) => {
    const a = await w.account('failed-pay', { clock: true })
    const start = w.now()
    await buy(a, 'pro_annual', 'month')
    await w.useCard(a, 'pm_card_chargeCustomerFail')
    await w.at(later(start, 1) + 3 * 3_600_000, a)
    await w.until('past due', async () => (await w.user(a)).subscriptionStatus === 'past_due', 90)
    c.note('billing page', (await w.billing(a)).after)
    c.check('cannot cancel with an unpaid bill', (await w.ask(a, '/api/account/billing', { step: 'cancel' })).status, 409)
    c.note('the bill', (await w.payBill(a, '378282246310005')).shown)
    await w.until('active', async () => (await w.user(a)).subscriptionStatus === 'active')
    c.check('nothing owed', (await w.ask(a, '/api/account/billing')).plan.owed, null)
    c.check('the card for the next bill is still the old one, as the page says', (await w.ask(a, '/api/account/billing')).plan.card.last4, '0341')
    c.check('the bill was paid with the other one', await w.paidWith(a), '0005')
    c.check('new card on our page', (await w.billing(a, ['Update card'])).said, 'Done. From now on we charge your Mastercard ending in 4444.')
    await w.at(later(start, 2) + 3 * 3_600_000, a)
    await w.until('the next renewal', async () => (await w.bills(a)).length === 3 && (await w.bills(a))[2][1] === 'paid', 90)
    c.check('paid with', await w.paidWith(a), '4444')
  }
  cases['a failed renewal, only a new card: what happens to the bill'] = async (c) => {
    const a = await w.account('failed-card', { clock: true })
    const start = w.now()
    await buy(a, 'pro_annual', 'month')
    await w.useCard(a, 'pm_card_chargeCustomerFail')
    await w.at(later(start, 1) + 3 * 3_600_000, a)
    await w.until('past due', async () => (await w.user(a)).subscriptionStatus === 'past_due', 90)
    const { said, after } = await w.billing(a, ['Update card'])
    c.note('page says', said)
    c.note('billing page', after)
    await w.quiet()
    const [bill] = await w.invoices(a)
    c.note('bill right after', [bill.status, bill.next_payment_attempt && day(bill.next_payment_attempt * 1000)])
    await w.at(later(start, 1) + 9 * DAY, a)
    c.check('paid by the next try, with the new card', [(await w.bills(a)).at(-1)[1], await w.paidWith(a)], ['paid', '4444'])
    c.check('active', (await w.user(a)).subscriptionStatus, 'active')
  }

  // ── Cancelling ──
  for (const period of ['year', 'month']) {
    cases[`cancel by the ${period}, keep, cancel and let it end`] = async (c) => {
      const a = await w.account(`cancel-${period}`, { clock: true })
      const start = w.now()
      await buy(a, 'pro_annual', period)
      const end = next(start, period)
      const cancel = async (yes) => {
        const { shown, said, after } = await w.billing(a, yes ? ['Cancel plan', 'Go on to cancel'] : ['Keep my plan'])
        if (shown) c.note('Stripe showed', shown)
        c.check('page says', said, yes ? 'Your plan is cancelled.' : 'Done. Your plan goes on as before.')
        c.note('billing page', after)
      }
      await cancel(true)
      await w.until('ending', async () => (await w.user(a)).subscriptionStatus === 'ending')
      c.check('runs until', await ends(a), day(end))
      c.note('usage page, cancelled', await w.text(a, '/dashboard/usage'))
      const up = await w.ask(a, '/api/upgrade/checkout', { plan: 'business', period })
      c.check('no bigger plan meanwhile', up.status, 400)
      await cancel(false)
      await w.until('kept', async () => (await w.user(a)).subscriptionStatus === 'active')
      c.check('renews', await ends(a), day(end))
      await cancel(true)
      await w.until('ending again', async () => (await w.user(a)).subscriptionStatus === 'ending')
      await w.at(end + 3 * 3_600_000, a)
      await w.until('Free', async () => (await w.user(a)).planTier === 'free', 90)
      c.check('Free', [await has(a), await sum(a)], [['free', null, 'canceled'], 1000])
      c.check('charged once', await w.bills(a), [first('pro_annual', period)])
      c.note('usage page, ended', await w.text(a, '/dashboard/usage'))
    }
    // ── Renewals ──
    cases[`a renewal by the ${period} that fails through all retries`] = async (c) => {
      const a = await w.account(`dunning-${period}`, { clock: true })
      const start = w.now()
      await buy(a, 'pro_annual', period)
      const end = next(start, period)
      await w.useCard(a, 'pm_card_chargeCustomerFail')
      await w.at(end + 3 * 3_600_000, a)
      await w.until('past due', async () => (await w.user(a)).subscriptionStatus === 'past_due', 90)
      c.check('keeps the plan while Stripe retries', (await w.user(a)).planTier, 'pro_annual')
      c.note('usage page, failed', await w.text(a, '/dashboard/usage'))
      for (const days of [10, 20, 29]) {
        await w.at(end + days * DAY, a)
        const [i] = await w.invoices(a)
        c.note(`after ${days} days`, [(await w.subscription(a)).status, i.status, i.attempt_count, i.next_payment_attempt && day(i.next_payment_attempt * 1000), await has(a)])
      }
      c.check('Stripe cancels it, and they are on Free', [(await w.subscription(a)).status, await has(a)], ['canceled', ['free', null, 'canceled']])
      c.note('usage page, after the retries', await w.text(a, '/dashboard/usage'))
      c.note('views', await sum(a))
    }
    cases[`a renewal by the ${period} that fails, then is paid`] = async (c) => {
      const a = await w.account(`late-${period}`, { clock: true })
      const start = w.now()
      await buy(a, 'starter', period)
      const end = next(start, period)
      await w.useCard(a, 'pm_card_chargeCustomerFail')
      await w.at(end + 3 * 3_600_000, a)
      await w.until('past due', async () => (await w.user(a)).subscriptionStatus === 'past_due', 90)
      await w.at(end + 2 * DAY, a)
      await w.useCard(a, 'pm_card_visa')
      const open = (await w.invoices(a)).find((i) => i.status === 'open')
      if (open) await w.stripe.invoices.pay(open.id).catch((e) => c.note('paying', e.message))
      await w.until('active', async () => (await w.user(a)).subscriptionStatus === 'active')
      await w.quiet()
      const price = USD.starter[period] * 100
      await all(c, a, 'starter', period, [first('starter', period), ['subscription_cycle', 'paid', price, price]], { renews: period === 'year' ? later(start, 24) : later(start, 2) })
    }
  }
  cases['monthly renewals from the 31st'] = async (c) => {
    const a = await w.account('months', { clock: true })
    const start = w.now()
    await buy(a, 'pro_annual', 'month')
    for (let n = 1; n <= 3; n++) {
      await w.at(later(start, n) + 3 * 3_600_000, a)
      await w.until(`renewal ${n}`, async () => (await w.bills(a)).filter((b) => b[1] === 'paid').length === n + 1, 90)
      await w.quiet()
      const { period, limit } = await w.usage(a)
      c.check(`month ${n}`, [await ends(a), period.start, period.end, limit.included], [day(later(start, n + 1)), day(later(start, n)), day(later(start, n + 1)), 250_000])
    }
  }
  cases['a refunded monthly plan left running is charged again, and we hear about it'] = async (c) => {
    const a = await w.account('leftrunning', { clock: true })
    const start = w.now()
    await buy(a, 'pro_annual', 'month')
    await w.stripe.refunds.create({ payment_intent: await w.paymentOf((await w.invoices(a))[0].id) })
    await w.until('Free', async () => (await w.user(a)).planTier === 'free')
    c.note('trying to buy', (await w.ask(a, '/api/upgrade/checkout', { plan: 'starter', period: 'month' })).error)
    await w.at(later(start, 1) + 3 * 3_600_000, a)
    await w.until('the renewal', async () => (await w.bills(a)).length === 2 && (await w.bills(a))[1][1] === 'paid', 90)
    await w.quiet()
    c.check('still Free', (await w.user(a)).planTier, 'free')
    c.check('admins told', (await w.mails(a.email)).filter((m) => /without having a plan/.test(m.subject)).length, 1)
  }

  // ── The lifetime offer ──
  const lifetime = { planTier: 'pro_lifetime', billingCycle: 'one_time', stripePaymentIntentId: 'pi_from_years_ago', loyaltyUpgradeEligible: true }
  cases['lifetime owner: Pro for $49, and $49 again the second year'] = async (c) => {
    const a = await w.account('lifetime', { clock: true, ...lifetime, upgradedAt: '2026-01-05T00:00:00.000Z' })
    const start = w.now()
    const { said, total: shown } = await buyByHand(a, 'pro_annual', 'year')
    c.note('Stripe showed', shown)
    c.note('success page', said)
    c.check('first year', await w.bills(a), [['subscription_create', 'paid', 4900, 4900]])
    c.check('no limit', await sum(a), null)
    c.note('usage page', await w.text(a, '/dashboard/usage'))
    await w.at(later(start, 12) + 3 * 3_600_000, a)
    await w.until('the renewal', async () => (await w.bills(a)).length === 2 && (await w.bills(a))[1][1] === 'paid', 90)
    await w.quiet()
    c.check('second year', (await w.bills(a))[1], ['subscription_cycle', 'paid', 4900, 4900])
    c.check('next renewal', [await has(a), await ends(a)], [['pro_annual', 'annual', 'active'], day(later(start, 24))])
    await w.stripe.subscriptions.cancel((await w.user(a)).stripeSubscriptionId)
    await w.until('lifetime again', async () => (await w.user(a)).planTier === 'pro_lifetime')
  }
  cases['lifetime owner on $49 moves up to Business'] = async (c) => {
    const a = await w.account('lifetime-up', { ...lifetime, upgradedAt: '2026-01-05T00:00:00.000Z' })
    await buy(a, 'pro_annual', 'year')
    const { shown, said } = await w.change(a, { plan: 'business', period: 'year' })
    c.note('Stripe showed', shown)
    c.note('page after it', said)
    await hasPlan(a, 'business', 'year')
    c.check('coupon is for Pro only: 199 - 49 today', (await w.bills(a)).at(-1), ['subscription_update', 'paid', 15000, 15000])
  }
  cases['lifetime owner on $49 goes to monthly at Stripe: we hear about the discount'] = async (c) => {
    const a = await w.account('lifetime-month', { clock: true, ...lifetime, upgradedAt: '2026-01-05T00:00:00.000Z' })
    const start = w.now()
    await buy(a, 'pro_annual', 'year')
    c.note('Stripe showed', (await w.changeAtStripe(a, 'pro_annual', 'month')).shown)
    await w.at(later(start, 12) + 3 * 3_600_000, a)
    await w.until('the renewal', async () => (await w.bills(a)).length === 2, 90)
    await w.quiet()
    c.note('bills', await w.bills(a))
    c.note('account', [await has(a), await ends(a)])
    c.check('admins told', (await w.mails(a.email)).filter((m) => /discount/.test(m.subject)).length, 1)
  }
  cases['lifetime owner: refund of the $49 leaves lifetime Pro'] = async (c) => {
    const a = await w.account('lifetime-refund', { ...lifetime, upgradedAt: '2026-01-05T00:00:00.000Z' })
    await buy(a, 'pro_annual', 'year')
    await w.stripe.refunds.create({ payment_intent: await w.paymentOf((await w.invoices(a))[0].id) })
    await w.until('lifetime again', async () => (await w.user(a)).planTier === 'pro_lifetime')
    c.check('lifetime', (await w.user(a)).billingCycle, 'one_time')
  }

  // ── Chargebacks ──
  cases['a chargeback on a plan ends it'] = async (c) => {
    const a = await w.account('chargeback')
    await w.payFast(a, { plan: 'pro_annual', period: 'year' }, { token: 'tok_createDispute' })
    const dispute = await w.until('the dispute at Stripe', async () => {
      const [charge] = (await w.stripe.charges.list({ customer: (await w.user(a)).stripeCustomerId || 'cus_none' }).catch(() => ({ data: [] }))).data
      return charge?.disputed && (await w.stripe.disputes.list({ charge: charge.id })).data[0]
    }, 90)
    const event = (await w.stripe.events.list({ type: 'charge.dispute.created', limit: 20 })).data.find((e) => e.data.object.id === dispute.id)
    c.note('fields of the event', Object.keys(event.data.object).filter((k) => /customer|charge|payment_intent|metadata/.test(k)))
    c.check('the event has no customer id', 'customer' in event.data.object, false)
    await w.quiet()
    c.check('plan has ended', (await w.user(a)).planTier, 'free')
    c.check('payment noted', await paidOf(a), [['subscription', 9900, 'disputed']])
  }
  cases['a chargeback on a $5 pack takes the views back'] = async (c) => {
    const a = await w.account('chargeback-pack')
    await w.payFast(a, { topups: 1 }, { token: 'tok_createDispute' })
    await w.until('the views back', async () => (await w.rows('view_topups', a))[0]?.views_taken_back === 10_000, 90)
    c.check('balance', (await w.rows('view_accounts', a))[0].topup_balance, 0)
  }

  // ── Events twice, and in another order ──
  for (const order of ['twice', 'backwards']) {
    cases[`every event ${order}`] = async (c) => {
      const a = await w.account(`events-${order}`, { clock: true })
      const box = []
      w.held.set(a.customer, box)
      const handAll = async () => {
        await wait(6000)
        const events = box.splice(0)
        c.note('order', events.map((e) => e.type))
        for (const e of order === 'backwards' ? [...events].reverse() : events.flatMap((e) => [e, e])) c.check(e.type, await w.hand(e), 200)
      }
      const start = w.now()
      const buying = w.payFast(a, { plan: 'starter', period: 'month' })
      buying.catch(() => {})
      await w.until('the purchase', () => box.some((e) => e.type === 'checkout.session.completed'), 90)
      await handAll()
      await buying
      await all(c, a, 'starter', 'month', [first('starter', 'month')], { renews: later(start, 1) })
      c.check('one payment noted', await paidOf(a), [['subscription', 600, 'succeeded']])
      const moving = w.change(a, { plan: 'pro_annual', period: 'year' })
      moving.catch(() => {})
      await w.until('the bill', () => box.some((e) => e.type === 'invoice.paid'), 90)
      await handAll()
      await moving
      c.check('Pro by the year', [await has(a), await sum(a), await ends(a)], [['pro_annual', 'annual', 'active'], 3_000_000, day(later(w.now(), 12))])
      const pack = w.payFast(a, { topups: 1 })
      pack.catch(() => {})
      await w.until('the pack', () => box.some((e) => e.type === 'checkout.session.completed'), 90)
      await handAll()
      await pack
      c.check('one pack', (await w.rows('view_accounts', a))[0].topup_balance, 100_000)
      c.check('payments noted once each', (await paidOf(a)).map(([kind]) => kind), ['subscription', 'subscription_update'])
      w.held.delete(a.customer)
      await w.stripe.subscriptions.cancel((await w.user(a)).stripeSubscriptionId)
      await w.until('Free', async () => (await w.user(a)).planTier === 'free')
      const buyEvent = w.log.find((e) => e.customer === a.customer && e.type === 'checkout.session.completed')
      await w.hand(await w.stripe.events.retrieve(buyEvent.id))
      c.check('the first event again, after the end, gives nothing', (await w.user(a)).planTier, 'free')
    }
  }
  return cases
}
