import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'
import { byPricing, NOW } from '@/lib/pricing-words'
import { BANNER_KB } from '@/lib/banner-size'

export const metadata: Metadata = {
  title: 'Squarespace Cookie Banner | Code Injection Setup',
  description:
    byPricing(`Add cookie consent to Squarespace in under 5 minutes using Code Injection. No developer needed. GDPR, CCPA, and PIPEDA compliant. ${byPricing('$99 one-time, about', `Paid plans from ${NOW.starter}, about`)} ${BANNER_KB} KB gzipped.`, `Add cookie consent to Squarespace in under 5 minutes using Code Injection. No developer needed. GDPR, CCPA, and PIPEDA modes. ${byPricing('$99 one-time, about', `Paid plans from ${NOW.starter}, about`)} ${BANNER_KB} KB gzipped.`),
  keywords: [
    'squarespace cookie banner',
    'squarespace cookie consent',
    'squarespace gdpr compliance',
    'how to add cookie consent to squarespace',
    'squarespace code injection cookie',
    'squarespace privacy compliance',
  ],
  alternates: {
    canonical: '/integrations/squarespace',
  },
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Squarespace Cookie Banner | Code Injection Setup',
    description:
      byPricing('Add cookie consent to Squarespace in under 5 minutes using Code Injection. No developer needed. GDPR, CCPA, and PIPEDA compliant.', 'Add cookie consent to Squarespace in under 5 minutes using Code Injection. No developer needed. GDPR, CCPA, and PIPEDA modes.'),
    type: 'article',
    url: '/integrations/squarespace',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Squarespace Cookie Banner | Code Injection Setup',
    description:
      byPricing('Add cookie consent to Squarespace in under 5 minutes using Code Injection. No developer needed. GDPR, CCPA, and PIPEDA compliant.', 'Add cookie consent to Squarespace in under 5 minutes using Code Injection. No developer needed. GDPR, CCPA, and PIPEDA modes.'),
  },
}

export default function SquarespaceIntegrationLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
