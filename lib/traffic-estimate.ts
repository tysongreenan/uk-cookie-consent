import { PLAN_ORDER, PLAN_SETTINGS, formatViewsShort, formatViewsTiny, type MeteredPlan } from '@/lib/plan-settings'

/** The size groups of the public list: "among the 1,000 busiest", "among the 5,000 busiest" and so on. */
export const SIZE_GROUPS = [1_000, 5_000, 10_000, 50_000, 100_000, 500_000, 1_000_000] as const
export type SizeGroup = (typeof SIZE_GROUPS)[number]

/** Typical banner views a month in each group. Sources and sums: docs/traffic-estimate.md. */
export const TYPICAL_VIEWS: Record<SizeGroup, number> = {
  1_000: 115_000_000,
  5_000: 27_000_000,
  10_000: 9_000_000,
  50_000: 3_500_000,
  100_000: 2_000_000,
  500_000: 400_000,
  1_000_000: 150_000,
}

/** Groups where the next size down is about as likely. */
const CLOSE: SizeGroup[] = [100_000, 500_000]

export interface TrafficAnswer {
  plan: MeteredPlan
  /** "Business fits." */
  title: string
  /** "About 1 million views a month, our best guess." */
  basis: string
}

const LARGEST = PLAN_ORDER[PLAN_ORDER.length - 1]

/** Null for a site that isn't in the list: we know nothing about it, so the box asks for its visitors instead. */
export function answerFor(size: SizeGroup | null): TrafficAnswer | null {
  if (size === null) return null
  const views = TYPICAL_VIEWS[size]
  const plan = PLAN_ORDER.find((plan) => PLAN_SETTINGS[plan].monthlyViews >= views)
  if (!plan) {
    const { name, monthlyViews } = PLAN_SETTINGS[LARGEST]
    return { plan: LARGEST, title: `${name} is the closest.`, basis: `Over ${formatViewsShort(monthlyViews)} views a month, our best guess.` }
  }
  return { plan, title: `${PLAN_SETTINGS[plan].name} fits.`, basis: `About ${formatViewsShort(views)} views a month, our best guess.${CLOSE.includes(size) ? ' You can switch later.' : ''}` }
}

/** People know their visitors, not their banner views. Why it is one: docs/traffic-estimate.md. */
export const VIEWS_PER_VISITOR = 1

export interface VisitorChoice { value: MeteredPlan | 'unsure'; label: string; answer: TrafficAnswer }

/** What a visitor can tap: one choice per plan limit, then "Not sure". */
export const VISITOR_CHOICES: VisitorChoice[] = [
  ...PLAN_ORDER.map((plan, i): VisitorChoice => {
    const visitors = (of: MeteredPlan) => PLAN_SETTINGS[of].monthlyViews / VIEWS_PER_VISITOR
    return {
      value: plan,
      label: plan === LARGEST ? `Over ${formatViewsTiny(visitors(PLAN_ORDER[i - 1]))}` : `Up to ${formatViewsTiny(visitors(plan))}`,
      answer: { plan, title: `${PLAN_SETTINGS[plan].name} fits.`, basis: `It covers about ${formatViewsShort(visitors(plan))} visitors a month.` },
    }
  }),
  {
    value: 'unsure',
    label: 'Not sure',
    answer: { plan: 'free', title: `Start on ${PLAN_SETTINGS.free.name}.`, basis: 'We count your real views and email you if you need more.' },
  },
]

/** Sites where each path is somebody else's page: "etsy.com/shop/name" says nothing about the shop's size. */
const PAGES_OF_OTHERS = /^(?:([a-z]{2}|m|web|business)\.)?(facebook\.com|instagram\.com|tiktok\.com|x\.com|twitter\.com|youtube\.com|linkedin\.com|etsy\.com|linktr\.ee|medium\.com|google\.[a-z.]{2,6}|(?:sites|maps|business)\.google\.com|github\.com|pinterest\.[a-z.]{2,6}|patreon\.com|yelp\.[a-z.]{2,6}|tripadvisor\.[a-z.]{2,6}|ebay\.[a-z.]{2,6}|reddit\.com|t\.me|wa\.me|threads\.(?:com|net))$/

/** Endings that don't exist, and what people meant. */
const WRONG_ENDINGS: [RegExp, string][] = [[/\.(con|cmo|comm|vom|xom|ocm)$/, '.com'], [/\.(ogr|orgg)$/, '.org'], [/\.(nte|nett)$/, '.net']]

/**
 * What to look up: "https://www.Shop.example/page" -> "shop.example", or null when it isn't
 * a public domain name. Forgives the usual slips in typing. For a page on somebody else's
 * site the path stays on, which matches nothing in the list. Never used to open the site.
 */
export function cleanDomain(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 300) return null
  const typed = input
    .trim()
    .replace(/^[<"'(]+|[>"')]+$/g, '')
    .replace(/^h?t?tps?[:;]?[/\\]+/i, '') // https://, http:/, https//, ttps://
    .replace(/^https?[:;]/i, '')
    .replace(/^[/\\]+/, '')
    .replace(/^w{2,4}[.,](?=[^/?#]*[^/?#.,\s][.,][^/?#.,\s])/i, '') // but "www.com" is a site
    .replace(/^[^/?#]*/, (host) => host.replace(/,/g, '.').replace(/\s*\.+\s*/g, '.').replace(/^\.|\.$/g, ''))
  if (!typed || /^[a-z][a-z0-9+.-]*:(?!\d+(?:[/?#]|$))/i.test(typed)) return null
  let url: URL
  try {
    url = new URL(`https://${typed}`)
  } catch {
    return null
  }
  if (url.username || url.password) return null
  let host = url.hostname.toLowerCase()
  for (const [wrong, right] of WRONG_ENDINGS) host = host.replace(wrong, right)
  if (host.length > 253 || !/^([a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(host)) return null
  return PAGES_OF_OTHERS.test(host) && url.pathname !== '/' ? host + url.pathname : host
}
