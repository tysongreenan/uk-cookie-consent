'use client'

import { useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { usePathname, useSearchParams } from 'next/navigation'
import { capturePageview, identifyUser, startPostHog, stopPostHog } from '@/lib/analytics'
import { startGoogleAnalytics, stopGoogleAnalytics } from '@/lib/google-analytics'
import { watchSiteConsent } from '@/lib/site-consent'

/**
 * The only place our own site starts visitor tracking. Both tools are statistics
 * tools, so both wait for the banner's analytics choice.
 */
export function ConsentedAnalytics() {
  useEffect(
    () =>
      watchSiteConsent((consent) => {
        if (consent?.analytics) {
          startPostHog()
          startGoogleAnalytics()
        } else {
          stopPostHog()
          stopGoogleAnalytics()
        }
      }),
    []
  )
  return null
}

// SPA page views on route change. Google Analytics counts these by itself.
export function PageViews() {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  useEffect(() => {
    const query = searchParams.toString()
    capturePageview(query ? `${pathname}?${query}` : pathname)
  }, [pathname, searchParams])

  return null
}

// Identify the person after sign-in. The session often arrives before PostHog
// has downloaded, and identifying only once used to lose the pre-signup person.
export function IdentifyUser() {
  const { data: session } = useSession()
  const userId = session?.user?.id
  const email = session?.user?.email
  const name = session?.user?.name
  const plan = session?.user?.planTier || 'free'

  useEffect(() => {
    if (!userId) return
    let interval = 0
    let timeout = 0
    const stopTimers = () => {
      window.clearInterval(interval)
      window.clearTimeout(timeout)
    }

    const stopWatching = watchSiteConsent((consent) => {
      stopTimers()
      if (!consent?.analytics || identifyUser(userId, { email, name, plan })) return
      interval = window.setInterval(() => {
        if (identifyUser(userId, { email, name, plan })) stopTimers()
      }, 200)
      timeout = window.setTimeout(stopTimers, 10000)
    })

    return () => {
      stopWatching()
      stopTimers()
    }
  }, [userId, email, name, plan])

  return null
}
