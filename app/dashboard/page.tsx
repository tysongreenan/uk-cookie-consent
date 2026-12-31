import { Metadata } from 'next'
import { DashboardClient } from './dashboard-client'
import { byPricing } from '@/lib/pricing-words'

export const metadata: Metadata = {
  title: 'Dashboard - Cookie Banner Generator',
  description: byPricing('Manage your cookie consent banners. Create, customize, and deploy GDPR & PIPEDA compliant cookie banners.', 'Manage your cookie consent banners. Create, customize, and deploy cookie banners with GDPR and PIPEDA modes.'),
  robots: 'noindex, nofollow', // Keep dashboard private
}

export default function DashboardPage() {
  return <DashboardClient />
}