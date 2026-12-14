import { Metadata } from 'next'
import { InteractiveBannerDemo } from '@/components/landing/interactive-banner-demo'
import { Footer } from '@/components/landing/footer'
import { Header } from '@/components/landing/header'
import { AEOStructuredData } from '@/components/seo/aeo-structured-data'

import { HeroV2 } from '@/components/landing/v2/hero-v2'
import { BuilderHeader } from '@/components/landing/v2/builder-wrap'
import { FeaturesBentoV2 } from '@/components/landing/v2/features-bento-v2'
import { LanguageSectionV2 } from '@/components/landing/v2/language-section-v2'
import { AccessibilitySectionV2 } from '@/components/landing/v2/accessibility-section-v2'
import { ComparisonSection } from '@/components/landing/v2/comparison-section'
import { PricingSection } from '@/components/landing/v2/pricing-section'
import { FaqV2 } from '@/components/landing/v2/faq-v2'
import { FinalCtaV2 } from '@/components/landing/v2/final-cta-v2'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'

export const metadata: Metadata = {
  title: 'Free Cookie Banner Generator for Canada | PIPEDA & Law 25',
  description: 'Build a free cookie banner for Canadian sites. Set PIPEDA, Quebec Law 25, GDPR, and CCPA consent choices, then paste one script on WordPress, Shopify, or any site.',
  keywords: [
    'cookie banner',
    'cookie banners',
    'cookie banner generator',
    'free cookie banner generator',
    'cookie banner generator free',
    'cookie consent banner',
    'cookie consent banner generator',
    'cookie banner for website',
    'cookie banner Canada',
    'PIPEDA cookie banner',
    'law 25 cookie banner',
    'GDPR cookie banner',
    'CCPA cookie banner',
    'cookie banner WordPress',
    'cookie banner Shopify',
    'free cookie consent banner',
    'free cookie banner',
    'cookie consent',
    'custom cookie banner',
    'no code cookie banner',
  ],
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Free Cookie Banner Generator for Canada | PIPEDA & Law 25',
    description: 'Build a free cookie banner for Canadian sites. PIPEDA, Quebec Law 25, GDPR, and CCPA consent choices. Paste one script on any site.',
    type: 'website',
    locale: 'en_CA',
  },
  alternates: {
    canonical: 'https://www.cookie-banner.ca',
    // Only list locales that actually exist (no fake /fr hreflang).
    languages: {
      'en-ca': 'https://www.cookie-banner.ca',
      'x-default': 'https://www.cookie-banner.ca',
    },
  },
}

export default function HomePage() {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://www.cookie-banner.ca'

  return (
    <div className="min-h-screen bg-background">
      <AEOStructuredData baseUrl={baseUrl} />
      <Header />
      <main>
        <HeroV2 />
        <BuilderHeader />
        <InteractiveBannerDemo />
        <FeaturesBentoV2 />
        <LanguageSectionV2 />
        <AccessibilitySectionV2 />
        <ComparisonSection />
        <PricingSection />
        <FaqV2 />
        <FinalCtaV2 />
      </main>
      <Footer />
    </div>
  )
}
