import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { byPricing } from '@/lib/pricing-words'

export const metadata: Metadata = {
  title: byPricing('Upgrade to Cookie Banner Pro', 'Upgrade your plan'),
  description:
    byPricing('Upgrade to Cookie Banner Pro for unlimited banners, analytics, and hosted privacy policies.', 'Choose a plan by how often your banner is shown, or add more views.'),
  robots: { index: false, follow: false },
  alternates: {
    canonical: 'https://www.cookie-banner.ca/upgrade',
  },
}

export default function UpgradeLayout({ children }: { children: ReactNode }) {
  return children
}
