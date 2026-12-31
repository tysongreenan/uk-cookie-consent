import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { accountFromLink } from '@/lib/report-link'
import { offersSetting, stopOffers } from '@/lib/traffic-check'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

const goTo = (request: NextRequest, extra = '') => new NextResponse(null, { status: 303, headers: { Location: `/unsubscribe${request.nextUrl.search}${extra}` } })

/**
 * Stops offers without signing in, for whoever has the signed link from the email. Only a
 * POST does it: mail scanners open every address in an email. Works with every switch off,
 * because the link in an email that was sent has to keep working.
 */
export async function POST(request: NextRequest) {
  // A mail program's own "Unsubscribe" button; it wants an answer, not a page.
  const form = await request.formData().catch(() => null)
  const oneClick = form?.get('List-Unsubscribe') === 'One-Click'
  const account = accountFromLink(request.nextUrl.searchParams.get('a'), request.nextUrl.searchParams.get('s'), 'offers-off')
  if (!account) return oneClick ? NextResponse.json({ error: 'This link is not valid.' }, { status: 400 }) : goTo(request)
  try {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '')
    if ((await offersSetting(supabase, account))?.on) await stopOffers(supabase, account)
  } catch (error) {
    console.error('[UNSUBSCRIBE] could not save:', error instanceof Error ? error.message : error)
    return oneClick ? NextResponse.json({ error: 'Please try again.' }, { status: 500 }) : goTo(request, '&failed=1')
  }
  return oneClick ? NextResponse.json({ off: true }) : goTo(request)
}

/** Someone who opens the mail program's address themselves gets the page with the button. */
export const GET = (request: NextRequest) => goTo(request)
