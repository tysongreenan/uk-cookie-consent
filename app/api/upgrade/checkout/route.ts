import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { createClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'
import { getStripe } from '@/lib/stripe-client'
import { openCheckout, readPurchase } from '@/lib/plan-checkout'
import { newPricingOn } from '@/lib/plan-settings'

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || 'https://www.cookie-banner.ca'

    if (newPricingOn()) {
      const purchase = readPurchase(body)
      if (!purchase) return NextResponse.json({ error: "That plan isn't sold any more. Pick one on the pricing page." }, { status: 400 })
      const answer = await openCheckout({
        supabase: getSupabase(), stripe: getStripe(), userId: session.user.id, email: session.user.email, purchase, baseUrl: BASE_URL,
      })
      return 'url' in answer
        ? NextResponse.json({ url: answer.url })
        : NextResponse.json({ error: answer.error }, { status: answer.status })
    }

    const { userId, billingCycle = 'one_time' } = body

    if (userId !== session.user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!['one_time', 'annual'].includes(billingCycle)) {
      return NextResponse.json({ error: 'Invalid billing cycle' }, { status: 400 })
    }

    const stripe = getStripe()

    // Check for existing Stripe customer
    const supabase = getSupabase()
    const { data: user } = await supabase
      .from('User')
      .select('stripeCustomerId, planTier, loyaltyUpgradeEligible')
      .eq('id', session.user.id)
      .single()

    // Prevent double upgrades (allow loyalty upgrade from pro_lifetime to pro_annual)
    if (user?.planTier && user.planTier !== 'free') {
      if (billingCycle === 'one_time') {
        return NextResponse.json({ error: 'Already on a paid plan' }, { status: 400 })
      }
      if (billingCycle === 'annual' && user.planTier === 'pro_annual') {
        return NextResponse.json({ error: 'Already on annual plan' }, { status: 400 })
      }
    }

    const commonParams: Record<string, unknown> = {
      success_url: `${BASE_URL}/upgrade/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${BASE_URL}/upgrade?billing=${billingCycle}`,
      allow_promotion_codes: true,
      billing_address_collection: 'required' as const,
    }

    // Attach existing Stripe customer or email for new customers
    if (user?.stripeCustomerId) {
      commonParams.customer = user.stripeCustomerId
    } else {
      commonParams.customer_email = session.user.email || undefined
    }

    let checkoutSession: Stripe.Checkout.Session

    if (billingCycle === 'annual') {
      // ── Annual subscription checkout ──
      const ANNUAL_PRICE_ID = process.env.STRIPE_PRICE_ANNUAL
      if (!ANNUAL_PRICE_ID) {
        console.error('[CHECKOUT] STRIPE_PRICE_ANNUAL not configured')
        return NextResponse.json({ error: 'Annual pricing not configured' }, { status: 500 })
      }

      // Apply loyalty coupon for existing lifetime customers
      const discounts: Stripe.Checkout.SessionCreateParams.Discount[] = []
      const LOYALTY_COUPON = process.env.STRIPE_COUPON_LOYALTY
      if (LOYALTY_COUPON && user?.loyaltyUpgradeEligible) {
        discounts.push({ coupon: LOYALTY_COUPON })
      }

      // Stripe rejects allow_promotion_codes combined with discounts —
      // when the loyalty coupon applies, it replaces the promo-code field.
      if (discounts.length > 0) {
        delete commonParams.allow_promotion_codes
      }

      checkoutSession = await stripe.checkout.sessions.create({
        ...commonParams,
        payment_method_types: ['card'],
        line_items: [{ price: ANNUAL_PRICE_ID, quantity: 1 }],
        mode: 'subscription',
        subscription_data: {
          metadata: {
            userId: session.user.id,
            userEmail: session.user.email || '',
            planTier: 'pro_annual',
            billingCycle: 'annual',
          },
        },
        metadata: {
          userId: session.user.id,
          userEmail: session.user.email || '',
          planTier: 'pro_annual',
          billingCycle: 'annual',
        },
        ...(discounts.length > 0 ? { discounts } : {}),
      })
    } else {
      // ── One-time payment checkout ──
      checkoutSession = await stripe.checkout.sessions.create({
        ...commonParams,
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: 'usd',
              product_data: {
                name: 'Cookie Banner Pro — Lifetime',
                description: 'All current Pro features forever. Security patches included. One-time payment.',
                images: [`${BASE_URL}/logo.png`],
              },
              unit_amount: 9900,
              tax_behavior: 'exclusive',
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        metadata: {
          userId: session.user.id,
          userEmail: session.user.email || '',
          planTier: 'pro_lifetime',
          billingCycle: 'one_time',
        },
        invoice_creation: {
          enabled: true,
          invoice_data: {
            footer: 'Thank you for your purchase. This invoice serves as your tax receipt.',
          },
        },
        payment_intent_data: {
          receipt_email: session.user.email || undefined,
        },
      })
    }

    return NextResponse.json({ url: checkoutSession.url })

  } catch (error: any) {
    console.error('[CHECKOUT] Error creating checkout session:', {
      message: error?.message,
      type: error?.type,
      code: error?.code,
      statusCode: error?.statusCode,
      raw: error?.raw?.message,
    })
    const shown = newPricingOn() ? "We couldn't open the payment page. Nothing was charged. Please try again." : 'Failed to create checkout session'
    return NextResponse.json({ error: shown }, { status: 500 })
  }
}
