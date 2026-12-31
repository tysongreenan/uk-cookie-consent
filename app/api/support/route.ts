import { NextRequest, NextResponse } from 'next/server'
import { sendEmail } from '@/lib/email'
import { newPricingOn } from '@/lib/plan-settings'
import { RateLimit } from '@/lib/rate-limit'
import { TRAP_FIELD, checkSupport, supportEmail } from '@/lib/support-message'

export const dynamic = 'force-dynamic'

// When it can't count, it doesn't send: the page then shows our address.
const perVisitor = new RateLimit({ name: 'support-form', windowMs: 60 * 60 * 1000, maxRequests: 5, failClosed: true })
// Everyone together, so a flood can't use up the mail that password resets need.
const perDay = new RateLimit({ name: 'support-form-all', windowMs: 24 * 60 * 60 * 1000, maxRequests: 100, failClosed: true })

/** Mails a visitor's question to support, and to nobody else. Never stores or logs what they typed. */
export async function POST(request: NextRequest) {
  if (!newPricingOn()) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  // Another website can't send this type without asking us first.
  if (!request.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'Not sent' }, { status: 415 })
  const body = await request.json().catch(() => null)
  const { value, errors } = checkSupport(body)
  if (errors) return NextResponse.json({ errors }, { status: 400 })
  // Not "sent": if this was a person after all, they have to know it didn't go.
  if (body[TRAP_FIELD]) return NextResponse.json({ error: 'Not sent' }, { status: 422 })
  if (!(await perVisitor.check(request)).allowed || !(await perDay.checkKey('all')).allowed) return NextResponse.json({ error: 'Not sent' }, { status: 429 })
  if (!(await sendEmail(supportEmail(value)))) return NextResponse.json({ error: 'Not sent' }, { status: 502 })
  return NextResponse.json({ sent: true })
}
