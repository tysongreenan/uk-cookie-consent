/**
 * The choice made in our own site's cookie banner. Trackers on cookie-banner.ca
 * start from this and nothing else: no saved cookie means no.
 */

export type SiteConsent = { analytics: boolean; marketing: boolean }

export function readSiteConsent(): SiteConsent | null {
  if (typeof document === 'undefined') return null
  const match = document.cookie.match(/(?:^|; )cookie_consent=([^;]+)/)
  if (!match) return null
  try {
    const consent = JSON.parse(decodeURIComponent(match[1]))
    // banner.js throws this choice away, and asks again, once the browser's privacy signal is off.
    if (consent?.gpc_auto && !(navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl) return null
    return { analytics: consent?.analytics === true, marketing: consent?.marketing === true }
  } catch {
    return null
  }
}

/**
 * Runs now and after every change. banner.js fires this event once it has saved
 * the cookie, and again when it reads a saved choice. The cookie is read rather
 * than the event, so a region where the banner assumes consent still counts as no.
 */
export function watchSiteConsent(onChange: (consent: SiteConsent | null) => void): () => void {
  const read = () => onChange(readSiteConsent())
  window.addEventListener('cookie-consent-update', read)
  read()
  return () => window.removeEventListener('cookie-consent-update', read)
}
