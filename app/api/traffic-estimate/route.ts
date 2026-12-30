import { NextRequest, NextResponse } from 'next/server'
import { answerFor, cleanDomain } from '@/lib/traffic-estimate'
import { newPricingOn } from '@/lib/plan-settings'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  if (!newPricingOn()) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const body = await request.json().catch(() => null)
  const domain = cleanDomain(body?.domain)
  if (!domain) return NextResponse.json({ error: 'Enter a domain like yoursite.com.' }, { status: 400 })
  // Made up until the real lookup is connected: too wide to use, a mid-size site, a very busy one.
  const [low, high] = [[50_000, 250_000], [120_000, 300_000], [2_000_000, 5_000_000]][domain.length % 3]
  return NextResponse.json({ ...answerFor(domain, low, high), sample: true })
}
