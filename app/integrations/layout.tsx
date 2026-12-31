import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'
import { byPricing } from '@/lib/pricing-words'

export const metadata: Metadata = {
  title: byPricing('Cookie Banner Integrations | Add GDPR Compliance to Any Platform', 'Cookie Banner Integrations | Add a GDPR Banner to Any Platform'),
  description:
    byPricing('Integrate a GDPR-compliant cookie banner with WordPress, Shopify, Squarespace, Wix, React, and Google Tag Manager. Step-by-step guides for every platform.', 'Add a cookie banner with a GDPR mode to WordPress, Shopify, Squarespace, Wix, React, and Google Tag Manager. Step-by-step guides for every platform.'),
  keywords:
    'cookie banner integrations, gdpr cookie consent integration, cookie banner wordpress, cookie banner shopify, cookie consent platforms, cookie compliance integration',
  alternates: {
    canonical: 'https://www.cookie-banner.ca/integrations',
  },
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: byPricing('Cookie Banner Integrations | Add GDPR Compliance to Any Platform', 'Cookie Banner Integrations | Add a GDPR Banner to Any Platform'),
    description:
      byPricing('Integrate a GDPR-compliant cookie banner with WordPress, Shopify, Squarespace, Wix, React, and Google Tag Manager.', 'Add a cookie banner with a GDPR mode to WordPress, Shopify, Squarespace, Wix, React, and Google Tag Manager.'),
    type: 'website',
  },
}

export default function IntegrationsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
