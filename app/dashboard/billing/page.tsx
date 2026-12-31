import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { newPricingOn } from '@/lib/plan-settings'
import { BillingClient } from './billing-client'

export const metadata: Metadata = { title: 'Billing', robots: { index: false, follow: false } }

export default function BillingPage() {
  if (!newPricingOn()) notFound()
  return <BillingClient />
}
