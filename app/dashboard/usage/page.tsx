import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { newPricingOn } from '@/lib/plan-settings'
import { UsageClient } from './usage-client'

export const metadata: Metadata = { title: 'Usage', robots: { index: false, follow: false } }

export default function UsagePage() {
  if (!newPricingOn()) notFound()
  return <UsageClient />
}
