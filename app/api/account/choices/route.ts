import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { createClient } from '@supabase/supabase-js'
import { authOptions } from '@/lib/auth'
import { loadChoiceTotals } from '@/lib/choice-totals'
import { canAccessFeature } from '@/lib/plan-restrictions'
import { newPricingOn } from '@/lib/plan-settings'
import { usageViewer } from '@/lib/plan-usage'
import type { PlanTier } from '@/types'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

/** Accepted and declined per month, for the account behind the current workspace. Totals only: the rest is Pro's statistics. */
export async function GET() {
  if (!newPricingOn()) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '')
  try {
    const viewer = await usageViewer(supabase, session.user.id)
    if (viewer.access === 'none') return NextResponse.json({ error: 'Only the owner and admins of this workspace can see these totals.' }, { status: 403 })
    const { data: account, error } = await supabase.from('User').select('id, planTier, currentTeamId').eq('id', viewer.accountId).single()
    if (error || !account) throw new Error(error?.message || 'account not found')
    const planTier: string = account.planTier || 'free'
    if (!canAccessFeature(planTier as PlanTier, 'hasChoiceTotals')) return NextResponse.json({ error: 'These totals come with Starter.', access: 'plan' }, { status: 403 })
    return NextResponse.json(await loadChoiceTotals(supabase, { ...account, planTier }))
  } catch (error) {
    console.error('[CHOICES] could not load:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: "We couldn't load your totals." }, { status: 500 })
  }
}
