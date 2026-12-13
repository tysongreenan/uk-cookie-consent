/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest'
import { generateBannerHTML } from '@/lib/banner-generator'
import { hostedInstallSnippet } from '@/lib/install-snippet'

// Free banners put our attribution link on customer sites. Google counts followed
// links that a widget spreads across many sites as link spam, so every one must be nofollow.
const base = {
  compliance: {}, name: 'Test', position: 'bottom', theme: 'light', language: 'auto',
  colors: { background: '#fff', text: '#111', button: '#3b82f6', buttonText: '#ffffff', link: '#3b82f6' },
  text: { title: 'We use cookies', message: 'This website uses cookies.', acceptButton: 'Accept', rejectButton: 'Decline', preferencesButton: 'Preferences' },
  behavior: { autoShow: true, dismissOnScroll: false, showPreferences: true, cookieExpiry: 365 },
  branding: { logo: { enabled: false, url: '', position: 'left', maxWidth: 120, maxHeight: 40 }, privacyPolicy: { url: '', text: '', openInNewTab: true, required: false }, footerLink: { enabled: true, text: 'Cookie Settings', position: 'floating', floatingPosition: 'bottom-left', style: 'floating' } },
  layout: { width: 'full', borderRadius: 8, padding: 20, margin: 20, shadow: 'medium', animation: 'fade' },
  scripts: { strictlyNecessary: [], functionality: [], trackingPerformance: [], targetingAdvertising: [] },
  advanced: { googleConsentMode: true, customCSS: '', customJS: '' },
}

function ourLinks(html: string) {
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${html}</body>`, 'text/html')
  return Array.from(doc.querySelectorAll('a')).filter((a) => /^https?:\/\/(www\.)?cookie-banner\.ca/.test(a.getAttribute('href') || ''))
}

describe('attribution links on customer sites', () => {
  it.each(['bottom', 'top', 'center'])('free banner (%s): every link to us is nofollow', (position) => {
    const links = ourLinks(generateBannerHTML({ ...structuredClone(base), position } as any, { showBranding: true }))
    expect(links.length).toBeGreaterThanOrEqual(3) // banner, preferences modal, always-visible line
    for (const a of links) expect(a.getAttribute('rel')?.split(/\s+/)).toContain('nofollow')
  })

  it('preferences modal link keeps noreferrer', () => {
    const links = ourLinks(generateBannerHTML(structuredClone(base) as any, { showBranding: true }))
    expect(links.some((a) => a.getAttribute('rel') === 'nofollow noopener noreferrer')).toBe(true)
  })

  it('a privacy policy hosted on our domain is nofollow, a customer one is not', () => {
    const own: any = structuredClone(base)
    own.branding.privacyPolicy = { url: 'https://www.cookie-banner.ca/p/acme/privacy-policy', text: 'Privacy', openInNewTab: false, required: false }
    const ownLinks = ourLinks(generateBannerHTML(own, { showBranding: false }))
    expect(ownLinks).toHaveLength(1)
    expect(ownLinks[0].getAttribute('rel')).toBe('nofollow')

    const theirs: any = structuredClone(base)
    theirs.branding.privacyPolicy = { url: 'https://acme.example/privacy', text: 'Privacy', openInNewTab: true, required: false }
    const doc = new DOMParser().parseFromString(generateBannerHTML(theirs, { showBranding: false }), 'text/html')
    expect(doc.querySelector('a[href="https://acme.example/privacy"]')?.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('paid banner: no links to us at all', () => {
    expect(ourLinks(generateBannerHTML(structuredClone(base) as any, { showBranding: false }))).toHaveLength(0)
  })

  it('noscript fallback in the install snippet is nofollow', () => {
    const links = ourLinks(hostedInstallSnippet('banner-123', { showBranding: true }).replace(/<\/?noscript>/g, ''))
    expect(links).toHaveLength(1)
    expect(links[0].getAttribute('rel')?.split(/\s+/)).toContain('nofollow')
  })
})
