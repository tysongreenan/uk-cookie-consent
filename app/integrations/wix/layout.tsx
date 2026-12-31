import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'
import { byPricing } from '@/lib/pricing-words'

export const metadata: Metadata = {
  title: 'Free Wix Cookie Banner — No App Market Fees (2027)',
  description: byPricing('Add a free cookie banner to Wix in 5 minutes. No App Market install needed — paste one snippet via HTML embed or Velo. GDPR & CCPA compliant, about 28 KB gzipped.', 'Add a free cookie banner to Wix in 5 minutes. No App Market install needed — paste one snippet via HTML embed or Velo. GDPR & CCPA modes, about 28 KB gzipped.'),
  keywords: 'wix cookie banner, wix cookie consent, wix cookie consent apps, cookie banner wix, wix gdpr compliance, how to add cookie consent to wix, wix velo cookie banner, wix cookie consent banner, free wix cookie banner, wix ccpa compliance',
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Free Wix Cookie Banner — No App Market Fees (2027)',
    description: byPricing('Add a free cookie banner to Wix in 5 minutes. No App Market install, about 28 KB gzipped. GDPR & CCPA compliant.', 'Add a free cookie banner to Wix in 5 minutes. No App Market install, about 28 KB gzipped. GDPR & CCPA modes.'),
    type: 'article',
  },
  alternates: {
    canonical: '/integrations/wix',
  },
}

export default function WixIntegrationLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
