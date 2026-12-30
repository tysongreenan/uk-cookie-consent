import { cheapestPlan, formatViewsShort, type MeteredPlan } from '@/lib/plan-settings'

export interface TrafficAnswer {
  /** 'found': sure enough to name a plan. 'unknown': we can't tell, and say so. */
  status: 'found' | 'unknown'
  /** The domain as we read it: "sway.ca" for "https://www.sway.ca/". */
  domain: string
  /** "over 3 million banner views a month", or empty when we can't tell. */
  title: string
  /** The plan to point at. Free when we can't tell. */
  plan: MeteredPlan
  /** We can't put a number on it, but it is far past what Free includes. */
  busy?: boolean
}

/**
 * What a site in the top 10,000 has at the very least. Checked in December 2026 against sites
 * that publish their page views: those in this group had 20 million a month or more. Not
 * every page view shows the banner, so this counts one in seven.
 */
const TOP_SITE_VIEWS = 3_000_000

/**
 * Names a plan only when the site's size leaves no doubt. Smaller groups in the list span
 * ten times or more in views, which could mean Pro as well as Business, so they get no plan.
 */
export function answerFor(domain: string, size: 'top' | 'busy' | null): TrafficAnswer {
  if (size !== 'top') return { status: 'unknown', domain, title: '', plan: 'free', busy: size === 'busy' }
  return { status: 'found', domain, title: `over ${formatViewsShort(TOP_SITE_VIEWS)} banner views a month`, plan: cheapestPlan(TOP_SITE_VIEWS) }
}

/**
 * "https://www.Shop.example/page" -> "shop.example", or null when it isn't a public
 * domain name. Only ever used to look something up in a list: never to open the site.
 */
export function cleanDomain(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 300) return null
  let host: string
  try {
    const typed = input.trim()
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`)
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return null
    host = url.hostname.toLowerCase().replace(/\.$/, '').replace(/^www\./, '')
  } catch {
    return null
  }
  if (host.length > 253 || !/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(host)) return null
  return host
}
