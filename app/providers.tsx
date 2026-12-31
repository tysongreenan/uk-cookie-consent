'use client'

import { Suspense } from 'react'
import { SessionProvider } from 'next-auth/react'
import { ThemeProvider } from 'next-themes'
import { ConsentedAnalytics, PageViews, IdentifyUser } from '@/components/providers/consented-analytics'

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <ConsentedAnalytics />
        <Suspense fallback={null}>
          <PageViews />
        </Suspense>
        <IdentifyUser />
        {children}
      </ThemeProvider>
    </SessionProvider>
  )
}
