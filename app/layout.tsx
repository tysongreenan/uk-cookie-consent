import type { Metadata, Viewport } from 'next'
import { Inter, Inter_Tight, IBM_Plex_Mono, Caveat } from 'next/font/google'
import './globals.css'

// ToDesktop-style system (Mobbin reference): Inter for UI and body, Inter Tight
// for headings, IBM Plex Mono for small badges, Caveat for hand-written notes.
const sans = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
})
const display = Inter_Tight({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-display',
  display: 'swap',
})
const hand = Caveat({
  subsets: ['latin'],
  weight: ['500'],
  variable: '--font-hand',
  display: 'swap',
})
const mono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
})
import { Providers } from './providers'
import { Toaster } from 'react-hot-toast'
import { TooltipProvider } from '@/components/ui/tooltip'
import { HIDE_RESET_LINK } from '@/lib/reset-link'

// Tell the browser both schemes are supported so dark-mode visitors get a dark
// canvas before CSS loads (no white flash).
export const viewport: Viewport = {
  colorScheme: 'light dark',
}

export const metadata: Metadata = {
  title: {
    default: 'Free Cookie Banner Generator for Canada | PIPEDA & Law 25',
    template: '%s'
  },
  description: 'Build a free cookie banner for Canadian sites. Set PIPEDA, Quebec Law 25, GDPR, and CCPA consent choices, then paste one script on WordPress, Shopify, or any site.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'https://www.cookie-banner.ca'),
  icons: {
    icon: '/favicon.svg',
    shortcut: '/favicon.svg',
    apple: '/favicon.svg',
  },
  keywords: [
    'cookie banner generator',
    'cookie banner generator free',
    'free cookie banner generator',
    'cookie banner',
    'cookie consent banner',
    'cookie banner for website',
    'cookie consent banner generator',
    'law 25 cookie banner',
    'GDPR cookie banner',
    'PIPEDA cookie banner',
    'CCPA cookie banner',
    'cookie banner Canada',
    'cookie consent generator',
    'free cookie consent banner',
    'free cookie banner',
    'cookie banners',
    'cookie consent',
  ],
  verification: {
    google: 'A3HHfv-cqaYqh6td64AMTu4v8TT8xuLZmpBQh2zWvBY',
  },
  openGraph: {
    title: 'Free Cookie Banner Generator for Canada | PIPEDA & Law 25',
    description: 'Build a free cookie banner for Canadian sites. PIPEDA, Quebec Law 25, GDPR, and CCPA consent choices. Paste one script on any site.',
    type: 'website',
    locale: 'en_CA',
  },
  // No title or description here: pages would inherit the homepage's. X reads
  // og:title, og:description and og:image when the twitter: ones are missing.
  twitter: {
    card: 'summary_large_image',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* First of all: takes the code and email out of a password reset link before any tracker reads the address */}
        <script dangerouslySetInnerHTML={{ __html: HIDE_RESET_LINK }} />

        {/* Google Consent Mode v2 — MUST come before any trackers or banner script */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('consent', 'default', {
                'analytics_storage': 'denied',
                'ad_storage': 'denied',
                'ad_user_data': 'denied',
                'ad_personalization': 'denied',
                'wait_for_update': 500
              });
            `,
          }}
        />

        {/* 🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁 */}
        {/* 🍁 Cookie Consent Banner - HOSTED SCRIPT (cookie-banner.ca)  🍁 */}
        {/* 🍁 Place this code in your <head> section                    🍁 */}
        {/* 🍁 IMPORTANT: Place as high as possible to block trackers    🍁 */}
        {/* 🍁 Updates automatically - no need to change this code!      🍁 */}
        {/* 🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁 */}

        <script async src="https://www.cookie-banner.ca/api/v1/banner.js?id=eb2e7ccc-3c74-4ca4-86ca-2bf2cd1fc6b8"></script>

        {/* 🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁 */}
        {/* 🍁 End HOSTED SCRIPT - Powered by cookie-banner.ca           🍁 */}
        {/* 🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁🍁 */}

        {/* Google Analytics and PostHog are not here on purpose: components/providers/consented-analytics.tsx
            loads them after the visitor accepts. Tag Manager is added by the banner, after the same yes. */}
      </head>
      <body className={`${sans.variable} ${display.variable} ${mono.variable} ${hand.variable} font-sans antialiased`} suppressHydrationWarning>
        <Providers>
            <TooltipProvider>
            {children}
            <Toaster
              position="bottom-right"
              toastOptions={{
                duration: 4000,
                style: {
                  background: 'hsl(var(--card))',
                  color: 'hsl(var(--card-foreground))',
                  border: '1px solid hsl(var(--border))',
                },
              }}
            />
            </TooltipProvider>
        </Providers>
      </body>
    </html>
  )
}
