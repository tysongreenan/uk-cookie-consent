import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'
import { byPricing } from '@/lib/pricing-words'
import { BANNER_KB } from '@/lib/banner-size'

export const metadata: Metadata = {
  title: 'Free WordPress Cookie Banner — No Plugin, 2-Min Setup (2027)',
  description:
    byPricing(`Add a free cookie banner to WordPress without a plugin. One script tag in your header, about ${BANNER_KB} KB gzipped, works with every theme. GDPR & CCPA compliant. No monthly fees.`, `Add a free cookie banner to WordPress without a plugin. One script tag in your header, about ${BANNER_KB} KB gzipped, works with every theme. GDPR & CCPA modes. Free to start, paid plans optional.`),
  keywords: [
    'wordpress cookie banner',
    'cookie banner wordpress',
    'wordpress cookie consent',
    'wordpress cookie banner plugin',
    'wordpress cookie banner free',
    'wordpress cookiebanner',
    'how to add cookie banner to wordpress',
    'wordpress cookie compliance',
    'wordpress gdpr cookie banner',
    'cookie banner integration with wordpress',
    'cookiebot alternative wordpress',
    'wordpress cookie banner no plugin',
  ],
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Free WordPress Cookie Banner — No Plugin, 2-Min Setup (2027)',
    description:
      byPricing(`Add a free cookie banner to WordPress without a plugin. One script tag, about ${BANNER_KB} KB gzipped, works with every theme. GDPR & CCPA compliant.`, `Add a free cookie banner to WordPress without a plugin. One script tag, about ${BANNER_KB} KB gzipped, works with every theme. GDPR & CCPA modes.`),
    type: 'article',
    url: 'https://www.cookie-banner.ca/integrations/wordpress',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Free WordPress Cookie Banner — No Plugin Needed (2027)',
    description:
      `Add a free cookie banner to WordPress without a plugin. One script tag, about ${BANNER_KB} KB gzipped, works with every theme.`,
  },
  alternates: {
    canonical: '/integrations/wordpress',
  },
}

export default function WordPressIntegrationLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
