import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { createClient } from '@supabase/supabase-js'
import { authOptions } from '@/lib/auth'
import { openBill } from '@/lib/plan-payment'
import { billedBy, isMeteredPlan, newPricingOn } from '@/lib/plan-settings'
import { getStripe } from '@/lib/stripe-client'
import { priceIdOf } from '@/lib/stripe-plans'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

/**
 * GET /api/upgrade/change?plan=business: did moving to this plan work? `now` is the plan the
 * account has, and `done` whether that is the one asked about, paid by the year or, with
 * `&period=month`, by the month. `bill` is there while it still has to be paid.
 */
export async function GET(request: NextRequest) {
  if (!newPricingOn()) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const plan = request.nextUrl.searchParams.get('plan')
  if (!isMeteredPlan(plan)) return NextResponse.json({ error: 'No such plan' }, { status: 400 })
  try {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '')
    const { data: user, error } = await supabase.from('User').select('planTier, billingCycle, stripeSubscriptionId').eq('id', session.user.id).single()
    if (error || !user) throw new Error(error?.message || 'account not found')
    const now: string = user.planTier || 'free'
    const period = request.nextUrl.searchParams.get('period') === 'month' ? 'month' : 'year'
    const done = now === plan && billedBy(user) === period
    if (done || !user.stripeSubscriptionId) return NextResponse.json({ now, done, bill: null })
    const stripe = getStripe()
    const price = await priceIdOf(stripe, plan, period)
    return NextResponse.json({ now, done, bill: price && (await openBill(stripe, user.stripeSubscriptionId, price)) })
  } catch (error) {
    console.error('[PLAN CHANGE] could not look it up:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: "We couldn't look up this change." }, { status: 500 })
  }
}
