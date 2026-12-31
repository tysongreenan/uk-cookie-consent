import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { createClient } from '@supabase/supabase-js'
import { authOptions } from '@/lib/auth'
import { reportSetting, setReport } from '@/lib/monthly-report'
import { newPricingOn } from '@/lib/plan-settings'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

const db = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '')

/** Whether you get the monthly report. Always about your own account: the report goes to the owner. */
async function answer(change?: { on: boolean }) {
  if (!newPricingOn()) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const supabase = db()
    const setting = await reportSetting(supabase, session.user.id)
    if (!setting) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (!change) return NextResponse.json(setting)
    // Off is always allowed. On only makes sense on a plan that has it.
    if (change.on && !setting.included) return NextResponse.json({ error: 'The monthly report comes with Business.' }, { status: 403 })
    await setReport(supabase, session.user.id, change.on)
    return NextResponse.json({ ...setting, on: change.on })
  } catch (error) {
    console.error('[MONTHLY REPORT] setting:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}

export const GET = () => answer()

export async function PUT(request: Request) {
  const body = await request.json().catch(() => null)
  if (typeof body?.on !== 'boolean') return NextResponse.json({ error: 'Say on: true or false.' }, { status: 400 })
  return answer({ on: body.on })
}
