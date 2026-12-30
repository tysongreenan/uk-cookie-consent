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
    { sample: true, status: 'unknown', plan: 'free', title: "We couldn't tell how busy this site is.", detail: 'Most sites are too small to show up in public data. Start on Free: once the banner is on your site we count the real views and tell you which plan fits.' },
    { sample: true, status: 'found', plan: 'pro_annual', title: 'Roughly 50,000 to 250,000 views a month', detail: 'This is an estimate, not a count.' },
    { sample: true, status: 'found', plan: 'business_max', title: 'Roughly 2 to 5 million views a month', detail: 'This is an estimate, not a count.' },
  ]
  return NextResponse.json(sizes[domain.length % 3])
}
