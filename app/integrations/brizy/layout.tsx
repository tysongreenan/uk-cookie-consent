import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'
import { byPricing } from '@/lib/pricing-words'
import { BANNER_KB } from '@/lib/banner-size'

export const metadata: Metadata = {
  title: 'Brizy Cookie Consent | Cookie Banner for Brizy',
  description:
    byPricing(`Add a GDPR-compliant cookie banner to your Brizy WordPress site. Three install methods: HTML widget, functions.php, or header plugin. About ${BANNER_KB} KB gzipped, 3-minute setup.`, `Add a cookie banner with a GDPR mode to your Brizy WordPress site. Three install methods: HTML widget, functions.php, or header plugin. About ${BANNER_KB} KB gzipped, 3-minute setup.`),
  keywords: [
    'brizy cookie consent',
    'brizy wordpress cookie banner',
    'cookie banner brizy builder',
    'brizy gdpr cookie banner',
    'brizy html widget cookie consent',
  ],
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Brizy Cookie Consent | Cookie Banner for Brizy',
    description:
      byPricing(`Add a GDPR-compliant cookie banner to your Brizy WordPress site. Three install methods, about ${BANNER_KB} KB gzipped, 3-minute setup.`, `Add a cookie banner with a GDPR mode to your Brizy WordPress site. Three install methods, about ${BANNER_KB} KB gzipped, 3-minute setup.`),
    type: 'article',
    url: 'https://www.cookie-banner.ca/integrations/brizy',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Brizy Cookie Consent | Cookie Banner for Brizy',
    description:
      byPricing(`Add a GDPR-compliant cookie banner to your Brizy WordPress site. Three install methods, about ${BANNER_KB} KB gzipped.`, `Add a cookie banner with a GDPR mode to your Brizy WordPress site. Three install methods, about ${BANNER_KB} KB gzipped.`),
  },
  alternates: {
    canonical: '/integrations/brizy',
  },
}

export default function BrizyIntegrationLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
