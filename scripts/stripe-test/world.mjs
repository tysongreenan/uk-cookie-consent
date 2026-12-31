/**
 * What the cases in cases.mjs are made of: made-up accounts in the demo's database, a
 * browser that pays on Stripe's own test pages, Stripe's test clocks, and Stripe's events
 * handed to the site. Several cases run at once; they share one calendar (see `at`).
 */
import { randomUUID } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { deliver, eventReader, testIds, testStripe } from './settings.mjs'

export const DAY = 86_400_000
export const wait = (ms) => new Promise((done) => setTimeout(done, ms))
const idOf = (value) => (typeof value === 'string' ? value : value?.id ?? null)

export async function openWorld({ app, clockFile, headless = true }) {
  const stripe = testStripe()
  const ids = await testIds()
  const site = `http://localhost:${app}`
  const db = `http://localhost:${app + 1}`
  const browser = await chromium.launch({ channel: 'chrome', headless })
  const began = Date.now()
  let offset = 0
  writeFileSync(clockFile, '0')
  const now = () => Date.now() + offset

  // ── Database ──
  const rest = async (path, method = 'GET', body) => {
    const answer = await fetch(`${db}/rest/v1/${path}`, { method, ...(body ? { body: JSON.stringify(body) } : {}) })
    return answer.json()
  }
  const user = async (a) => (await rest(`User?id=eq.${a.id}`))[0]
  const setUser = (a, change) => rest(`User?id=eq.${a.id}`, 'PATCH', change)
  const rows = (table, a) => rest(`${table}?account_id=eq.${a.id}`)
  const mails = async (word) => (await (await fetch(`${db}/emails`)).json()).filter((m) => JSON.stringify(m).includes(word))

  // ── Events, handed over as they come ──
  const read = eventReader(stripe, Math.floor(began / 1000) - 5)
  /** Customers whose events wait until the case hands them over itself. */
  const held = new Map()
  /** Everything that went to the site, by customer. */
  const log = []
  let lastEvent = Date.now()
  let open = true
  const again = []
  /** Stripe dates an event by the real day, also when a test clock is a year ahead. In live mode the two are the same. */
  const ahead = new Map()
  const hand = async (event) => {
    if (!ahead.has(event.id)) ahead.set(event.id, Math.round(offset / 1000))
    const { status, body } = await deliver({ ...event, created: event.created + ahead.get(event.id) }, { app, secret: 'whsec_pricing_demo', now: now() })
    log.push({ id: event.id, type: event.type, customer: customerOf(event), created: event.created, reason: event.data.object.billing_reason, status, body })
    return status
  }
  const customerOf = (event) => idOf(event.data.object.customer)
  const pump = (async () => {
    while (open) {
      const events = await read().catch((error) => (console.error('events:', error.message), []))
      if (events.length) lastEvent = Date.now()
      for (const event of [...again.splice(0), ...events]) {
        // The test card disputes in the second it pays. A real chargeback comes weeks after.
        if (event.type === 'charge.dispute.created' && Date.now() / 1000 - event.created < 15) { again.push(event); continue }
        if (!ahead.has(event.id)) ahead.set(event.id, Math.round(offset / 1000))
        const box = held.get(customerOf(event))
        if (box) box.push(event)
        // Like Stripe, which sends it again when we answer with an error.
        else if (await hand(event) >= 500 && log.filter((e) => e.id === event.id).length < 5) again.push(event)
      }
      await wait(1200)
    }
  })()
  /** Until nothing has come from Stripe for a while. */
  const quiet = async (ms = 5000) => { const from = Date.now(); while (again.length || Date.now() - Math.max(lastEvent, from) < ms) await wait(300) }
  async function until(what, look, seconds = 60) {
    const end = Date.now() + seconds * 1000
    for (;;) {
      const found = await look()
      if (found) return found
      if (Date.now() > end) throw new Error(`waited ${seconds} s for: ${what}`)
      await wait(700)
    }
  }

  // ── One calendar for all cases: it moves when every running case waits for a later day ──
  let running = 0
  const waiting = []
  const move = () => {
    if (!running || waiting.length < running) return
    // Cases that started a few minutes apart go together.
    const first = Math.min(...waiting.map((w) => w.time))
    const due = waiting.filter((w) => w.time < first + 3_600_000)
    const next = Math.max(...due.map((w) => w.time))
    offset = Math.max(offset, next - Date.now())
    writeFileSync(clockFile, String(offset))
    for (const w of due) { waiting.splice(waiting.indexOf(w), 1); w.go() }
  }
  /** Waits for a day in the made-up calendar and brings the customer's clock at Stripe along. */
  async function at(time, ...accounts) {
    await new Promise((go) => { waiting.push({ time, go }); move() })
    await wait(300)
    const to = Math.floor(now() / 1000)
    await Promise.all(accounts.map(async ({ clock }) => {
      for (let reached = 0; reached < to;) {
        // Not more than two billing periods at a time, and Stripe says how far that is.
        const jump = await stripe.testHelpers.testClocks.advance(clock, { frozen_time: to }).then(() => to, (error) => {
          const limit = Number(error.message.match(/only advance it up to (\d+)/)?.[1])
          if (!limit) throw error
          return stripe.testHelpers.testClocks.advance(clock, { frozen_time: limit }).then(() => limit)
        })
        await until('the clock at Stripe', async () => (await stripe.testHelpers.testClocks.retrieve(clock)).status === 'ready', 120)
        reached = jump
      }
    }))
    await quiet()
  }

  // ── Accounts ──
  /** `clock`: with a customer on a test clock from the start. Without: a new customer made by the payment page. */
  async function account(name, { clock = false, country, ...more } = {}) {
    const id = randomUUID()
    // Stripe's test mode takes the buyer's country from an address like this.
    const email = `${name}-${id.slice(0, 6)}${country ? `+location_${country}` : ''}@example.com`
    const a = { id, email, name }
    if (clock) {
      a.clock = (await stripe.testHelpers.testClocks.create({ frozen_time: Math.floor(now() / 1000), name })).id
      a.customer = (await stripe.customers.create({ email, name, test_clock: a.clock })).id
    }
    const joined = new Date(now()).toISOString()
    await rest('User', 'POST', { id, name, email, password: null, planTier: 'free', billingCycle: null, currentTeamId: null, hasConsentBanner: true, createdAt: joined, upgradedAt: null, stripeCustomerId: a.customer ?? null, stripeSubscriptionId: null, stripePaymentIntentId: null, loyaltyUpgradeEligible: false, ...more })
    await rest('SimpleBanners', 'POST', { id: randomUUID(), userId: id, name: 'Main website', isActive: true, config: {}, createdAt: joined, updatedAt: joined })
    return a
  }
  const cookie = async (a) => (await fetch(`${db}/as/${a.id}`, { redirect: 'manual' })).headers.get('set-cookie').split(';')[0]
  async function ask(a, path, body) {
    const answer = await fetch(`${site}${path}`, { method: body ? 'POST' : 'GET', headers: { cookie: await cookie(a), 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) })
    return { status: answer.status, ...(await answer.json().catch(() => ({}))) }
  }
  const usage = async (a) => (await ask(a, '/api/account/usage')).usage

  // ── Browser ── A few pages at a time, or this computer and the site can't keep up.
  let pages = 0
  let paying = 0
  async function tab(a) {
    while (pages >= 5) await wait(200)
    pages++
    const context = await browser.newContext({ viewport: { width: 1200, height: 1000 }, locale: 'en-US' })
    const [name, value] = (await cookie(a)).split(/=(.*)/s)
    await context.addCookies([{ name, value, domain: 'localhost', path: '/', httpOnly: true, sameSite: 'Lax' }])
    // Our own live banner and trackers never load, and the page is on the made-up day.
    await context.route(/^https?:\/\/(?!localhost)/, (route) => (route.request().frame()?.page().url().startsWith('http://localhost') && !route.request().isNavigationRequest() ? route.abort() : route.continue()))
    await context.addInitScript((ms) => {
      if (location.hostname !== 'localhost') return
      const Real = Date
      globalThis.Date = class Date extends Real { constructor(...g) { g.length ? super(...g) : super(Real.now() + ms) } static now() { return Real.now() + ms } }
    }, offset)
    const page = await context.newPage()
    page.setDefaultTimeout(45_000)
    context.on('close', () => pages--)
    return page
  }
  const words = async (page) => (await page.locator('main').first().innerText()).replace(/\s*\n\s*/g, ' | ')
  async function text(a, path, ready) {
    const page = await tab(a)
    try {
      await page.goto(`${site}${path}`)
      if (ready) await page.getByText(ready).first().waitFor()
      else await page.waitForTimeout(3500)
      return await words(page)
    } finally { await page.context().close() }
  }
  const shot = async (page, name) => { await page.screenshot({ path: `${process.env.STRIPE_TEST_SHOTS || '.'}/${name}.png` }).catch(() => {}) }

  // The form is in frames whose names change, so look for the fields themselves.
  const fieldIn = (page) => (selector, seconds = 45) => until(`${selector} on Stripe's page`, async () => {
    for (const frame of page.frames()) if (await frame.locator(selector).count().catch(() => 0)) return frame.locator(selector).first()
  }, seconds)
  const seen = async (page) => (await page.locator('body').innerText()).replace(/\s*\n\s*/g, ' | ')

  /** Stripe checks for robots, which this is, and then sometimes doesn't send the payment. A new page mostly works. */
  const NOT_SENT = "Stripe's page didn't send the payment. Run this case again."
  /** Pays on Stripe's payment page. Gives what our own page after it says, or Stripe's error. */
  async function pay(...given) {
    for (let tries = 1; ; tries++) {
      try { return await payOnce(...given) } catch (error) { if (error.message !== NOT_SENT || tries === 3) throw error }
    }
  }
  async function payOnce(a, purchase, { card = '4242424242424242', expect = 'success' } = {}) {
    const opened = await ask(a, '/api/upgrade/checkout', purchase)
    if (!opened.url) throw new Error(`no payment page: ${opened.status} ${opened.error}`)
    // Stripe's payment page stops answering when many are filled in at once.
    while (paying >= 2) await wait(200)
    paying++
    const page = await tab(a)
    try {
      await page.goto(opened.url)
      const inFrame = fieldIn(page)
      const number = await inFrame('[name="number"]')
      await page.waitForTimeout(1500)
      const offered = await seen(page)
      const total = (await page.locator('#ProductSummary-totalAmount, #OrderDetails-TotalAmount').last().innerText().catch(() => '')).trim()
      await number.fill(card)
      await (await inFrame('[name="expiry"]')).fill('12 / 40')
      await (await inFrame('[name="cvc"]')).fill('123')
      // Someone who paid before has an address already.
      if (await inFrame('[name="addressLine1"]', 5).catch(() => null)) {
        await (await inFrame('[name="name"]')).fill('Test Person')
        await (await inFrame('[name="country"]')).selectOption('CA')
        for (const [field, value] of [['addressLine1', '1 Main Street'], ['locality', 'Toronto'], ['postalCode', 'M5V 2T6']]) await (await inFrame(`[name="${field}"]`)).fill(value)
        await (await inFrame('[name="administrativeArea"]')).selectOption('ON')
      }
      const save = await inFrame('[name="linkOptIn"]', 2).catch(() => null)
      if (await save?.isChecked().catch(() => false)) await save.uncheck({ force: true })
      const button = await inFrame('[data-testid="payment-form-submit-button"], [data-testid="hosted-payment-submit-button"]')
      // Pressed while the page is still working out the address, it does nothing.
      let sent = false
      page.on('request', (r) => { sent ||= /payment_pages\/[^/]+\/confirm/.test(r.url()) })
      for (let i = 0; i < 6 && !sent; i++) { await page.waitForTimeout(1500); await button.click({ timeout: 5000 }).catch(() => {}); await page.waitForTimeout(2500) }
      if (!sent) throw new Error(NOT_SENT)
      if (expect !== 'success') {
        await page.waitForTimeout(6000)
        return { total, said: (await Promise.all(page.frames().map((f) => f.locator('[role="alert"]').allInnerTexts().catch(() => [])))).flat().filter(Boolean) }
      }
      await page.waitForURL(/localhost.*upgrade\/success/, { timeout: 45_000 })
      return { total, offered, said: await outcome(page) }
    } catch (error) {
      await shot(page, `pay-${a.name}`)
      throw error
    } finally { paying--; await page.context().close() }
  }
  /** The page after paying says something for good within a minute. */
  async function outcome(page) {
    await page.waitForFunction(() => { const t = document.querySelector('main')?.innerText || ''; return t && !/^(Checking|Payment received)|Adding .* views/i.test(t) }, null, { timeout: 60_000 }).catch(() => {})
    return words(page)
  }

  /** Pays the same payment page without a browser, like `stripe trigger` does. For cases that are about what comes after. */
  async function payFast(a, purchase, { token = 'tok_visa' } = {}) {
    const opened = await ask(a, '/api/upgrade/checkout', purchase)
    if (!opened.url) throw new Error(`no payment page: ${opened.status} ${opened.error}`)
    const id = opened.url.match(/cs_test_\w+/)[0]
    const { amount_total } = await stripe.checkout.sessions.retrieve(id)
    const method = await stripe.paymentMethods.create({ type: 'card', card: { token }, billing_details: { name: 'Test Person', email: a.email, address: { line1: '1 Main Street', city: 'Toronto', state: 'ON', postal_code: 'M5V 2T6', country: 'CA' } } })
    await stripe.rawRequest('POST', `/v1/payment_pages/${id}/confirm`, { payment_method: method.id, expected_amount: amount_total })
    return { id }
  }

  /** Confirms a change of plan on Stripe's billing page. `url`: or the page that was opened some other way. */
  async function change(a, purchase, { url } = {}) {
    const opened = url ? { url } : await ask(a, '/api/upgrade/checkout', purchase)
    if (!opened.url) throw new Error(`no page for the change: ${opened.status} ${opened.error}`)
    const page = await tab(a)
    try {
      await page.goto(opened.url)
      const confirm = page.getByText(/^Confirm( and pay)?$/).last()
      await confirm.waitFor()
      await page.waitForTimeout(1500)
      const shown = (await page.locator('body').innerText()).replace(/\s*\n\s*/g, ' | ')
      await confirm.click()
      await page.waitForURL(/localhost/, { timeout: 60_000 }).catch(() => {})
      const back = page.url().startsWith(site)
      return { shown, back, said: back ? await outcome(page) : (await page.locator('body').innerText()).replace(/\s*\n\s*/g, ' | ') }
    } catch (error) {
      await shot(page, `change-${a.name}`)
      throw error
    } finally { await page.context().close() }
  }
  /**
   * Presses the buttons in `press`, one after another, on our own billing page and does what
   * Stripe's page asks when one of them goes there. Gives the page before and after, and Stripe's.
   */
  async function billing(a, press = [], { card = '5555555555554444' } = {}) {
    const page = await tab(a)
    const ready = () => page.getByRole('heading', { name: 'Receipts' }).waitFor()
    try {
      await page.goto(`${site}/dashboard/billing`)
      await ready()
      const before = await words(page)
      let shown = null
      for (const name of press) {
        await page.getByRole('button', { name, exact: true }).click()
        if (['Cancel plan', 'Keep my plan', 'Go on to cancel'].includes(name)) await page.waitForTimeout(600)
      }
      if (press.length) await page.waitForTimeout(2500)
      if (!page.url().startsWith(site) || ['Update card', 'Go on to cancel', 'Pay by the year', 'Pay by the month'].includes(press.at(-1))) {
        await page.waitForURL(/billing\.stripe\.com/)
        const confirm = page.getByText(/^(Confirm( and pay)?|Cancel plan|Cancel subscription|Add payment method)$/).last()
        await confirm.waitFor()
        await page.waitForTimeout(2000)
        shown = await seen(page)
        if (press.at(-1) === 'Update card') {
          const field = fieldIn(page)
          await (await field('[name="number"]')).fill(card)
          await (await field('[name="expiry"]')).fill('12 / 40')
          await (await field('[name="cvc"]')).fill('123')
          await (await field('[name="country"]')).selectOption('CA')
          await (await field('[name="postalCode"]')).fill('M5V 2T6')
          await page.waitForTimeout(1000)
          await page.locator('[data-testid="add-payment-method-confirm-button"]').click()
        } else await confirm.click()
        await page.waitForURL(/localhost.*dashboard\/billing/, { timeout: 60_000 })
        await ready()
      }
      // What was done is said once Stripe agrees.
      if (press.length) await page.waitForFunction(() => document.querySelector('main [role="status"]')?.textContent, null, { timeout: 30_000 }).catch(() => {})
      await page.waitForTimeout(1000)
      return { before, shown, said: await page.locator('main [role="status"]').first().innerText(), problem: await page.locator('main [role="alert"]').first().innerText().catch(() => ''), after: await words(page) }
    } catch (error) {
      await shot(page, `billing-${a.name}`)
      throw error
    } finally { await page.context().close() }
  }
  /** Pays an open bill on Stripe's page for it, with another card. */
  async function payBill(a, card = '5555555555554444') {
    const { plan } = await ask(a, '/api/account/billing')
    const page = await tab(a)
    try {
      await page.goto(plan.owed.url)
      const field = fieldIn(page)
      const number = await field('[name="number"]')
      await page.waitForTimeout(2000)
      const shown = await seen(page)
      await number.fill(card)
      await (await field('[name="expiry"]')).fill('12 / 40')
      await (await field('[name="cvc"]')).fill(card.startsWith('37') ? '1234' : '123')
      const country = await field('[name="country"]', 4).catch(() => null)
      if (country) {
        await country.selectOption('CA')
        await (await field('[name="postalCode"]', 4).catch(() => null))?.fill('M5V 2T6')
      }
      await page.getByRole('button', { name: /^Pay/ }).last().click()
      await page.getByText(/invoice paid|payment successful|^paid$/i).first().waitFor()
      return { shown }
    } catch (error) {
      await shot(page, `bill-${a.name}`)
      throw error
    } finally { await page.context().close() }
  }

  /** A change our own site doesn't offer: Stripe's page for the same thing. */
  async function changeAtStripe(a, plan, period) {
    const { stripeCustomerId: customer, stripeSubscriptionId: subscription } = await user(a)
    const { items } = await stripe.subscriptions.retrieve(subscription)
    const { url } = await stripe.billingPortal.sessions.create({
      customer, configuration: ids.portal, return_url: `${site}/dashboard/usage`,
      flow_data: { type: 'subscription_update_confirm', subscription_update_confirm: { subscription, items: [{ id: items.data[0].id, price: ids.prices[plan][period], quantity: 1 }] }, after_completion: { type: 'redirect', redirect: { return_url: `${site}/dashboard/usage` } } },
    })
    return change(a, null, { url })
  }

  // ── Stripe ──
  const subscription = async (a) => stripe.subscriptions.retrieve((await user(a)).stripeSubscriptionId)
  /** The card on file from now on. 'pm_card_chargeCustomerFail' can be saved, and every charge on it fails. */
  async function useCard(a, card) {
    const { stripeCustomerId: customer, stripeSubscriptionId: id } = await user(a)
    const method = await stripe.paymentMethods.attach(card, { customer })
    await stripe.customers.update(customer, { invoice_settings: { default_payment_method: method.id } })
    if (id) await stripe.subscriptions.update(id, { default_payment_method: method.id })
  }
  const invoices = async (a) => (await stripe.invoices.list({ customer: (await user(a)).stripeCustomerId, limit: 100 })).data
  /** Every bill as [reason, status, total, paid], oldest first, in cents. */
  const bills = async (a) => (await invoices(a)).reverse().map((i) => [i.billing_reason, i.status, i.total, i.amount_paid])
  /** The last four digits of the card that paid the newest paid bill. */
  const paidWith = async (a) => {
    const paid = (await invoices(a)).find((i) => i.status === 'paid' && i.amount_paid)
    const { latest_charge } = await stripe.paymentIntents.retrieve(await paymentOf(paid.id), { expand: ['latest_charge'] })
    return latest_charge.payment_method_details.card.last4
  }
  const paymentOf = async (invoiceId) => idOf((await stripe.invoicePayments.list({ invoice: invoiceId, limit: 1 })).data[0]?.payment.payment_intent)

  /** All at once would be more than Stripe's test mode and this computer take. Each group starts today again. */
  async function runCases(cases, groupOf = 14) {
    const results = []
    for (let i = 0; i < cases.length; i += groupOf) {
      offset = 0
      writeFileSync(clockFile, '0')
      await wait(500)
      results.push(...await runGroup(cases.slice(i, i + groupOf)))
    }
    return results
  }
  async function runGroup(cases) {
    const results = []
    running = cases.length
    await Promise.all(cases.map(async ([name, run]) => {
      const notes = []
      const checks = []
      const check = (what, got, wanted) => {
        const good = JSON.stringify(got) === JSON.stringify(wanted)
        checks.push({ what, good, ...(good ? { got } : { got, wanted }) })
        if (!good) console.log(`  ✗ ${name}: ${what}\n      got    ${JSON.stringify(got)}\n      wanted ${JSON.stringify(wanted)}`)
      }
      let error
      try { await run({ check, note: (what, value) => notes.push([what, value]) }) } catch (e) { error = e.message.split('\n')[0] }
      running--
      move()
      const passed = !error && checks.length > 0 && checks.every((c) => c.good)
      console.log(`${passed ? 'PASS' : 'FAIL'} ${name}${error ? `: ${error}` : ''}`)
      results.push({ name, passed, error, checks, notes })
    }))
    return results
  }
  const close = async () => { open = false; await pump; await browser.close() }

  return { stripe, ids, now, rest, user, setUser, rows, mails, held, hand, log, quiet, until, at, account, ask, usage, text, pay, payFast, change, changeAtStripe, billing, payBill, paidWith, subscription, useCard, invoices, bills, paymentOf, runCases, close }
}
