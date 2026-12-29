// Evidence for a chargeback: what we have on file about one Stripe customer.
import { NextRequest, NextResponse } from 'next/server'
import { generateDisputeEvidence } from '@/lib/dispute-evidence'

export const dynamic = 'force-dynamic'
// Next 14 saved supabase-js answers in GET routes even with force-dynamic. Keep this, whatever Next's default is.
export const fetchCache = 'force-no-store'

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Not by email: the address of a request ends up in the logs.
  const customerId = request.nextUrl.searchParams.get('customerId')
  if (!customerId) {
    return NextResponse.json({ error: 'Provide ?customerId=' }, { status: 400 })
  }

  try {
    const evidence = await generateDisputeEvidence(customerId)
    if (!evidence) {
      return NextResponse.json({ error: 'No customer found with this Stripe ID' }, { status: 404 })
    }
    console.log('[ADMIN] Dispute evidence read for', customerId)
    return NextResponse.json(evidence, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    // Only the message: the error reporter would also send the customer's details along.
    console.error('[ADMIN] Dispute evidence failed:', error instanceof Error ? error.message : 'unknown error')
    return NextResponse.json({ error: 'Could not build the evidence. See the logs.' }, { status: 500 })
  }
}
