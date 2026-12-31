/** Google Analytics for our own site. Nothing is asked of Google until this is called. */

export const GA_ID = 'G-QM1L8P6TT5'

const SCRIPT_ID = 'site-google-analytics'

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

export function startGoogleAnalytics(): void {
  const flags = window as unknown as Record<string, unknown>
  flags[`ga-disable-${GA_ID}`] = false
  // app/layout.tsx defines gtag and sets every signal to denied before any of this.
  const gtag = window.gtag
  if (!gtag) return
  // banner.js sends the same update a moment later; ours must be ahead of the config.
  gtag('consent', 'update', { analytics_storage: 'granted' })
  if (document.getElementById(SCRIPT_ID)) return

  gtag('js', new Date())
  gtag('config', GA_ID)
  const script = document.createElement('script')
  script.id = SCRIPT_ID
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`
  document.head.appendChild(script)
}

export function stopGoogleAnalytics(): void {
  const flags = window as unknown as Record<string, unknown>
  flags[`ga-disable-${GA_ID}`] = true
}
