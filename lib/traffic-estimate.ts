import { cheapestPlan, formatViewsShort, type MeteredPlan } from '@/lib/plan-settings'

export interface TrafficAnswer {
  /** 'found': a rough size. 'unknown': we can't tell, and say so. */
  status: 'found' | 'unknown'
  /** The domain as we read it: "sway.ca" for "https://www.sway.ca/". */
  domain: string
  /** "roughly 2 to 5 million banner views a month", or empty when we can't tell. */
  title: string
  /** The plan to point at. Free when we can't tell. */
  plan: MeteredPlan
  /** Made-up answer, only while the lookup isn't connected. */
  sample?: boolean
}

/** A guess wider than this (high over low) says too little to sell a paid plan on. */
const WIDEST_RANGE = 3

/** Turns a range of banner views a month into an answer. A weak guess points at Free, where real views get counted. */
export function answerFor(domain: string, low: number, high: number): TrafficAnswer {
  if (!(low > 0) || !(high >= low) || high / low > WIDEST_RANGE) return { status: 'unknown', domain, title: '', plan: 'free' }
  return {
    status: 'found',
    domain,
    title: `roughly ${formatViewsShort(low)} to ${formatViewsShort(high)} banner views a month`,
    plan: cheapestPlan(Math.sqrt(low * high)),
  }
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
