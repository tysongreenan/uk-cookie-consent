import { Metadata } from 'next'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'
import { BANNER_KB } from '@/lib/banner-size'

export const metadata: Metadata = {
  title: 'React Cookie Banner: Free Copy-Paste Example (2027)',
  description:
    `Copy-paste a free React or Next.js cookie banner: one script tag, no npm install, about ${BANNER_KB} KB gzipped. App Router, Vite, and CRA examples. GDPR and PIPEDA.`,
  keywords: 'react cookie banner, react cookie consent, react-cookie-consent, nextjs cookie banner, nextjs cookie consent, react cookie consent nextjs, lightweight cookie consent react, react gdpr cookie banner, cookie consent npm, npm cookie consent, react-cookie-consent npm, best react cookie consent library 2026, cookie banner react, next js cookie banner, next js cookie consent, cookie banner nextjs',
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'React Cookie Banner: Free Copy-Paste Example (2027)',
    description:
      `Copy-paste a free React or Next.js cookie banner: one script tag, no npm install, about ${BANNER_KB} KB gzipped. App Router, Vite, and CRA examples. GDPR and PIPEDA.`,
    type: 'article',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'React Cookie Banner: Free Copy-Paste Example (2027)',
    description:
      `Copy-paste a free React or Next.js cookie banner: one script tag, no npm install, about ${BANNER_KB} KB gzipped. App Router, Vite, and CRA examples. GDPR and PIPEDA.`,
  },
  alternates: {
    canonical: '/integrations/react',
  },
}

export default function ReactIntegrationLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
