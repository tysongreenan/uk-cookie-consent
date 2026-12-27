import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'

export const metadata: Metadata = {
  title: 'GDPR Cookie Banner Builder — Free Consent Tool (2027)',
  description:
    'Build a GDPR cookie banner with pre-consent script blocking, granular controls and consent logs. Free setup for websites, WordPress, Shopify and more.',
  keywords:
    'gdpr cookie banner, gdpr compliant cookie banner, gdpr cookie consent tool, gdpr cookie consent solution, free gdpr cookie banner, gdpr cookie banner generator, gdpr cookie compliance tool, eu cookie banner, gdpr cookie widget',
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'GDPR Cookie Banner Builder — Free Consent Tool (2027)',
    description:
      'Build a GDPR cookie banner with pre-consent blocking, granular controls and consent logs.',
    type: 'article',
  },
  alternates: {
    canonical: '/compliance/gdpr',
  },
}

export default function GDPRLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
