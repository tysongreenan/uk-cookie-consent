'use client'

import { Suspense, useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { InteractiveBannerDemo } from '@/components/landing/interactive-banner-demo'
import { Header } from '@/components/landing/header'
import { Footer } from '@/components/landing/footer'
import { PENDING_BANNER_CONFIG_KEY, savePendingBanner } from '@/lib/builder-draft'

function BuilderContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { data: session } = useSession()
  const url = searchParams.get('url')
  const saveStarted = useRef(false)

  // After signup, save the banner configured in the public builder and continue in the dashboard.
  useEffect(() => {
    // The session object changes when it refreshes. One save per visit, or it makes two banners.
    if (!session || saveStarted.current) {
      return
    }

    const savedConfig = localStorage.getItem(PENDING_BANNER_CONFIG_KEY)
    if (!savedConfig) {
      if (url) {
        router.push(`/dashboard/builder?url=${encodeURIComponent(url)}`)
      }
      return
    }

    saveStarted.current = true
    void savePendingBanner(fetch, session.user?.id).then((href) => router.push(href))
  }, [session, url, router])

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        <InteractiveBannerDemo initialUrl={url || undefined} />
      </main>
      <Footer />
    </div>
  )
}

export default function PublicBuilderPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground">Loading builder...</p>
        </div>
      </div>
    }>
      <BuilderContent />
    </Suspense>
  )
}
