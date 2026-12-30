import { NextRequest, NextResponse } from 'next/server'
import { cleanDomain, type TrafficAnswer } from '@/lib/traffic-estimate'
import { newPricingOn } from '@/lib/plan-settings'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  if (!newPricingOn()) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const body = await request.json().catch(() => null)
  const domain = cleanDomain(body?.domain)
  if (!domain) return NextResponse.json({ error: 'Enter a domain like yoursite.com.' }, { status: 400 })
  const sizes: TrafficAnswer[] = [
    { sample: true, domain, status: 'unknown', plan: 'free', title: '' },
    { sample: true, domain, status: 'found', plan: 'pro_annual', title: 'roughly 50,000 to 250,000 banner views a month' },
    { sample: true, domain, status: 'found', plan: 'business_max', title: 'roughly 2 to 5 million banner views a month' },
  ]
  return NextResponse.json(sizes[domain.length % 3])
}
