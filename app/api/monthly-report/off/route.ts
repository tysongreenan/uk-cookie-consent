import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { reportSetting, setReport } from '@/lib/monthly-report'
import { newPricingOn } from '@/lib/plan-settings'
import { accountFromLink } from '@/lib/report-link'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

const pageFor = (request: NextRequest) => `/monthly-report${request.nextUrl.search}`
const goTo = (path: string) => new NextResponse(null, { status: 303, headers: { Location: path } })

/**
 * Turns the monthly report off without signing in, for whoever has the signed link from the
 * email. Only a POST does it: mail scanners open every address in an email.
 */
export async function POST(request: NextRequest) {
  if (!newPricingOn()) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  // A mail program's own "Unsubscribe" button; it wants an answer, not a page.
  const form = await request.formData().catch(() => null)
  const oneClick = form?.get('List-Unsubscribe') === 'One-Click'
  const account = accountFromLink(request.nextUrl.searchParams.get('a'), request.nextUrl.searchParams.get('s'))
  if (!account) return oneClick ? NextResponse.json({ error: 'This link is not valid.' }, { status: 400 }) : goTo(pageFor(request))
  try {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '')
    if ((await reportSetting(supabase, account))?.on) await setReport(supabase, account, false)
  } catch (error) {
    console.error('[MONTHLY REPORT] could not turn off:', error instanceof Error ? error.message : error)
    return oneClick ? NextResponse.json({ error: 'Please try again.' }, { status: 500 }) : goTo(`${pageFor(request)}&failed=1`)
  }
  return oneClick ? NextResponse.json({ off: true }) : goTo(pageFor(request))
}

/** Someone who opens the mail program's address themselves gets the page with the button. */
export const GET = (request: NextRequest) => (newPricingOn() ? goTo(pageFor(request)) : NextResponse.json({ error: 'Not found' }, { status: 404 }))
