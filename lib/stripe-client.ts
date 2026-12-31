import Stripe from 'stripe'

/**
 * The Stripe client. Outside production, STRIPE_DEMO_PORT points it at a stand-in on
 * this computer (scripts/pricing-demo.mjs), so buying can be tried without Stripe.
 */
export function getStripe(options: Stripe.StripeConfig = {}): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error('Stripe secret key not configured')
  const demoPort = process.env.NODE_ENV !== 'production' && process.env.STRIPE_DEMO_PORT
  return new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2025-09-30.clover',
    ...options,
    ...(demoPort ? { host: 'localhost', port: demoPort, protocol: 'http' as const } : {}),
  })
}
