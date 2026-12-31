import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { createClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'
import { getStripe } from '@/lib/stripe-client'
import { TOPUP_KIND } from '@/lib/topups'
import {
  invoiceLinks,
  isCheckoutSessionId,
  isPaidPlan,
} from '@/lib/upgrade-success'

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

function customerIdFrom(checkout: Stripe.Checkout.Session): string | null {
  if (typeof checkout.customer === 'string') return checkout.customer
  return checkout.customer?.id || null
}

async function resolveInvoice(
  stripe: Stripe,
  checkout: Stripe.Checkout.Session
): Promise<Stripe.Invoice | null> {
  if (typeof checkout.invoice === 'object' && checkout.invoice) {
    return checkout.invoice
  }

  if (typeof checkout.invoice === 'string') {
    return stripe.invoices.retrieve(checkout.invoice)
  }

  const customerId = customerIdFrom(checkout)
  if (!customerId) return null

  const invoices = await stripe.invoices.list({
    customer: customerId,
    status: 'paid',
    limit: 5,
  })

  return (
    invoices.data.find((invoice) => invoice.amount_paid === checkout.amount_total) ||
    invoices.data[0] ||
    null
  )
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const sessionId = request.nextUrl.searchParams.get('session_id') || ''
    if (!isCheckoutSessionId(sessionId)) {
      return NextResponse.json({ error: 'Invalid checkout session' }, { status: 400 })
    }

    const stripe = getStripe()
    const checkout = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['invoice'],
    })

    if (checkout.metadata?.userId !== session.user.id) {
      return NextResponse.json({ error: 'Checkout session not found' }, { status: 404 })
    }

    const invoice = await resolveInvoice(stripe, checkout)
    const links = invoiceLinks(invoice)

    const supabase = getSupabase()
    const { data: user } = await supabase
      .from('User')
      .select('planTier, stripeCustomerId')
      .eq('id', session.user.id)
      .single()

    const paid = checkout.payment_status === 'paid'
    // The webhook does the work, usually within seconds. This says whether it has.
    const kind = checkout.metadata?.kind === TOPUP_KIND ? 'topup' : 'plan'
    let activated = isPaidPlan(user?.planTier)
    if (kind === 'topup') {
      const { data: credited } = await supabase.from('view_topups').select('views').eq('stripe_session_id', checkout.id).maybeSingle()
      activated = Boolean(credited)
    } else if (checkout.metadata?.cancelTo) {
      activated = user?.planTier === checkout.metadata.planTier
    }
    const planTier = checkout.metadata?.planTier || null
    const billingCycle = checkout.metadata?.billingCycle || null
    const checkoutCustomer =
      typeof checkout.customer === 'string'
        ? checkout.customer
        : checkout.customer?.id || null

    return NextResponse.json({
      paid,
      kind,
      views: Number(checkout.metadata?.views) || null,
      paymentStatus: checkout.payment_status,
      planTier,
      billingCycle,
      amount: checkout.amount_total,
      currency: checkout.currency,
      customerEmail: checkout.customer_details?.email || session.user.email || null,
      receiptUrl: links.hostedUrl,
      invoicePdf: links.pdfUrl,
      invoiceNumber: links.number,
      hasBillingPortal: Boolean(user?.stripeCustomerId || checkoutCustomer),
      activated,
      accountPlanTier: user?.planTier || 'free',
    })
  } catch (error: unknown) {
    const stripeError = error as { statusCode?: number; type?: string }
    if (stripeError.statusCode === 404 || stripeError.type === 'StripeInvalidRequestError') {
      return NextResponse.json({ error: 'Checkout session not found' }, { status: 404 })
    }
    console.error('[UPGRADE SESSION] Failed to load checkout session:', error)
    return NextResponse.json({ error: 'Failed to confirm purchase' }, { status: 500 })
  }
}
