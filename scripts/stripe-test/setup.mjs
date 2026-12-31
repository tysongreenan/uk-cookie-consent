/**
 * Puts the new pricing into Stripe's TEST mode: products, prices, the $5 pack, the lifetime
 * coupon and the customer portal. Safe to run twice: everything is looked up before it is
 * made. Called by proxy.mjs, which holds the key and only takes a test one.
 */
const PLANS = [
  { plan: 'starter', name: 'Starter', year: 49, month: 6 },
  { plan: 'pro_annual', name: 'Pro', year: 99, month: 12 },
  { plan: 'business', name: 'Business, 1 million views', year: 199, month: 24 },
  { plan: 'business_max', name: 'Business, 6 million views', year: 325, month: 39 },
]
const KEYS = { starter: 'starter', pro_annual: 'pro', business: 'business', business_max: 'business_max' }
const COUPON = 'cb_test_lifetime_50_off'

const PORTAL_SITE = 'cookie-banner'

/** The same settings as the launch makes in live mode. */
const portalSettings = (products) => ({
  metadata: { site: PORTAL_SITE },
  login_page: { enabled: false },
  features: {
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_cancel: { enabled: true, mode: 'at_period_end' },
    subscription_update: {
      enabled: true, default_allowed_updates: ['price'], proration_behavior: 'always_invoice', products,
      schedule_at_period_end: { conditions: [{ type: 'decreasing_item_amount' }, { type: 'shortening_interval' }] },
    },
  },
})

/** @param {import('stripe').default} stripe */
export async function setUpTestAccount(stripe, log = console.log) {
  if ((await stripe.balance.retrieve()).livemode !== false) throw new Error('This key is not for test mode. Nothing was changed.')

  const missingIsNull = (error) => { if (error?.code === 'resource_missing') return null; throw error }
  const product = async (id, name) =>
    (await stripe.products.retrieve(id).catch(missingIsNull)) ?? (log(`made product ${name}`), stripe.products.create({ id, name }))
  /** Pro by the year has no lookup key in live mode, so it has none here. */
  const price = async (productId, usd, interval, lookup_key, metadata) => {
    const { data } = await stripe.prices.list({ product: productId, active: true, limit: 100 })
    const fits = (p) => p.currency === 'usd' && p.unit_amount === usd * 100 && (p.recurring?.interval ?? null) === interval && p.lookup_key === (lookup_key ?? null)
    const old = data.find(fits)
    if (old) return old
    log(`made price ${lookup_key ?? productId} $${usd}${interval ? ` a ${interval}` : ''}`)
    return stripe.prices.create({
      product: productId, currency: 'usd', unit_amount: usd * 100, metadata,
      ...(interval ? { recurring: { interval } } : {}), ...(lookup_key ? { lookup_key, transfer_lookup_key: true } : {}),
    })
  }

  const prices = {}
  const products = []
  for (const { plan, name, year, month } of PLANS) {
    const { id } = await product(`cb_test_${plan}`, name)
    const yearly = await price(id, year, 'year', plan === 'pro_annual' ? null : `${KEYS[plan]}_yearly_usd`, { plan })
    const monthly = await price(id, month, 'month', `${KEYS[plan]}_monthly_usd`, { plan })
    prices[plan] = { year: yearly.id, month: monthly.id }
    products.push({ product: id, prices: [yearly.id, monthly.id] })
  }
  const pack = await product('cb_test_topup', 'Extra banner views')
  prices.topup = (await price(pack.id, 5, null, 'views_topup_usd', { kind: 'topup' })).id

  const coupon = (await stripe.coupons.retrieve(COUPON).catch(missingIsNull)) ?? await stripe.coupons.create({
    id: COUPON, name: 'Lifetime customers', amount_off: 5000, currency: 'usd', duration: 'forever', applies_to: { products: ['cb_test_pro_annual'] },
  })

  // Ours are marked, as in lib/stripe-portal.ts. The default ones belong to the whole account and are left alone.
  const { data: portals } = await stripe.billingPortal.configurations.list({ active: true, limit: 100 })
  const ours = portals.find((c) => c.metadata?.site === PORTAL_SITE)
  const settings = portalSettings(products)
  const { id: portal } = ours ? await stripe.billingPortal.configurations.update(ours.id, settings) : await stripe.billingPortal.configurations.create(settings)
  return { prices, coupon: coupon.id, portal }
}
