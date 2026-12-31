import { NextRequest, NextResponse } from 'next/server'
import { siteSize } from '@/lib/busy-sites'
import { MemoryRateLimit } from '@/lib/memory-rate-limit'
import { newPricingOn } from '@/lib/plan-settings'
import { answerFor, cleanDomain } from '@/lib/traffic-estimate'

export const dynamic = 'force-dynamic'

const limit = new MemoryRateLimit({ windowMs: 60_000, maxRequests: 20 })

/** Looks a domain up in a list on our own server. `plan: null` means it isn't in there. Never opens the site, and never stores or logs the domain. */
export async function POST(request: NextRequest) {
  if (!newPricingOn()) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!(await limit.check(request)).allowed) return NextResponse.json({ error: 'That was a lot of checks. Try again in a minute.' }, { status: 429 })
  const body = await request.json().catch(() => null)
  const domain = cleanDomain(body?.domain)
  if (!domain) return NextResponse.json({ error: 'Enter a domain like yoursite.com.' }, { status: 400 })
  return NextResponse.json(answerFor(siteSize(domain)) ?? { plan: null })
}
