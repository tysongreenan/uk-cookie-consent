// Every hour, once the new pricing is on: views used, emails, and the day a free banner stops.
// Does nothing while it is off. The work is in lib/usage-job.ts.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { newPricingOn } from '@/lib/plan-settings'
import { runUsageJob } from '@/lib/usage-job'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

export async function GET(request: NextRequest) {
  if (!process.env.CRON_SECRET || request.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!newPricingOn()) return NextResponse.json({ ok: true, off: true })
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '')
  try {
    const result = await runUsageJob(supabase)
    return NextResponse.json({ ok: result.failed === 0, ...result }, { status: result.failed ? 500 : 200 })
  } catch (error) {
    console.error('[PLAN USAGE] could not run:', error instanceof Error ? error.message : error)
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
