import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { createClient } from '@supabase/supabase-js'
import { authOptions } from '@/lib/auth'
import { newPricingOn } from '@/lib/plan-settings'
import { loadUsage, usageViewer } from '@/lib/plan-usage'
import { trafficProgress } from '@/lib/traffic-check'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

/** Views, limit and top-ups of the account behind the current workspace. */
export async function GET() {
  if (!newPricingOn()) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '')
  try {
    const viewer = await usageViewer(supabase, session.user.id)
    if (viewer.access === 'none') return NextResponse.json({ access: 'none', ownerName: viewer.ownerName })
    const usage = await loadUsage(supabase, viewer.accountId)
    // One line on the dashboard. Trouble with it is no reason to hold back the rest.
    const trafficCheck = await trafficProgress(supabase, viewer.accountId).catch((error) => {
      console.error('[USAGE] traffic check:', error instanceof Error ? error.message : error)
      return null
    })
    // What was paid, and what wasn't, is between us and the owner.
    return NextResponse.json({ access: viewer.access, ownerName: viewer.ownerName, usage: viewer.access === 'owner' ? usage : { ...usage, topups: [], paymentDue: false, renewsOn: null }, ...(trafficCheck ? { trafficCheck } : {}) })
  } catch (error) {
    console.error('[USAGE] could not load:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: "We couldn't load your views." }, { status: 500 })
  }
}
