import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'

export const metadata: Metadata = {
  title: 'Cookie Consent by Industry | Solutions for Every Business',
  description:
    'Industry-specific cookie consent solutions for e-commerce, healthcare, SaaS, finance, and education. Pre-configured compliance for your sector.',
  keywords:
    'cookie consent solutions, industry cookie compliance, cookie banner by industry, sector cookie consent, business cookie compliance',
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Cookie Consent by Industry | Solutions for Every Business',
    description:
      'Industry-specific cookie consent solutions for e-commerce, healthcare, SaaS, finance, and education. Pre-configured compliance for your sector.',
    type: 'website',
  },
  alternates: {
    canonical: '/solutions',
  },
}

export default function SolutionsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
