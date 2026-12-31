import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { createClient } from '@supabase/supabase-js'
import { authOptions } from '@/lib/auth'
import { STEPS, loadBilling, takeStep, type BillingStep } from '@/lib/billing'
import { newPricingOn } from '@/lib/plan-settings'
import { getStripe } from '@/lib/stripe-client'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

const db = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '')
const say = (error: string, status: number) => NextResponse.json({ error }, { status })

/** The person who holds the plan, or the answer for everyone else. Whose billing it is never comes from the browser. */
async function signedIn(): Promise<string | NextResponse> {
  if (!newPricingOn()) return say('Not found', 404)
  const session = await getServerSession(authOptions)
  return session?.user?.id ?? say('Unauthorized', 401)
}

/** The next charge, the card, what is owed and the receipts, as Stripe has them now. The owner only. */
export async function GET() {
  const userId = await signedIn()
  if (typeof userId !== 'string') return userId
  try {
    // The page shows the plan without this when Stripe is slow, so it doesn't wait long.
    const billing = await loadBilling(db(), getStripe({ timeout: 6000, maxNetworkRetries: 0 }), userId)
    return 'error' in billing ? say(billing.error, billing.status) : NextResponse.json(billing)
  } catch (error) {
    console.error('[BILLING] could not load:', error instanceof Error ? error.message : error)
    return say("We couldn't reach Stripe.", 502)
  }
}

/** Starts one step: { step: 'card' }. Answers a page of Stripe's to go to, or that it is done. */
export async function POST(request: NextRequest) {
  const userId = await signedIn()
  if (typeof userId !== 'string') return userId
  const { step } = await request.json().catch(() => ({}))
  if (!STEPS.includes(step)) return say('No such step', 400)
  try {
    const answer = await takeStep({
      supabase: db(), stripe: getStripe(), userId, step: step as BillingStep, baseUrl: process.env.NEXT_PUBLIC_BASE_URL || 'https://www.cookie-banner.ca',
    })
    return 'error' in answer ? say(answer.error, answer.status) : NextResponse.json(answer)
  } catch (error) {
    console.error(`[BILLING] step ${step} failed:`, error instanceof Error ? error.message : error)
    return say("That didn't work. Please try again, or email support@cookie-banner.ca.", 502)
  }
}
