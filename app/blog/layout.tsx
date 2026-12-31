import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'
import { byPricing } from '@/lib/pricing-words'

// Do NOT set alternates.canonical here — it would apply to every /blog/*
// post via layout inheritance. The index sets its own canonical in page.tsx;
// each post sets a self-referencing absolute canonical in [slug]/page.tsx.
export const metadata: Metadata = {
  title: 'Cookie Consent Blog — GDPR, CCPA & Privacy Guides',
  description: byPricing('Expert guides on cookie consent, GDPR compliance, CCPA requirements, and privacy law. Learn how to make your website compliant with free tutorials and tools.', 'Expert guides on cookie consent, GDPR compliance, CCPA requirements, and privacy law. Free tutorials and tools for your website.'),
  keywords: 'cookie consent blog, gdpr cookie guides, ccpa compliance articles, cookie banner tutorials, privacy law guides',
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Cookie Consent Blog — GDPR, CCPA & Privacy Guides',
    description: 'Expert guides on cookie consent, GDPR compliance, CCPA requirements, and privacy law.',
    type: 'website',
  },
}

export default function BlogLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
