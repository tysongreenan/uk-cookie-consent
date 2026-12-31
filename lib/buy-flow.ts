/** Buying a plan: which plan, by the month or the year, and who may buy it. The pop-up, /upgrade, sign-up and checkout share this. */
import type { UsageAnswer } from '@/components/usage/use-usage'
import {
  PLAN_ORDER, PLAN_SETTINGS, REFUND_LINE, YEARLY_PLANS, formatViewsShort, formatViewsTiny, includedViews, isBusiness, isMeteredPlan, planLabelFor, priceOf, type BillingPeriod, type MeteredPlan,
} from '@/lib/plan-settings'
import { longDay, moveUpFor, moveUpPrice } from '@/lib/usage-copy'
import { isoDay, toYearly } from '@/lib/usage-math'

export interface Buy { plan: MeteredPlan; period: BillingPeriod }

/** Picked at first, on the switch above the cards and in the steps. */
export const DEFAULT_PERIOD: BillingPeriod = 'year'
export const BOTH_PERIODS: BillingPeriod[] = ['month', 'year']
export const PERIOD_NAME: Record<BillingPeriod, string> = { month: 'Monthly', year: 'Yearly' }
/** Added to a link to the cards, so their switch opens on this one. */
export const periodQuery = (period: BillingPeriod | null | undefined): string => (period && period !== DEFAULT_PERIOD ? `?period=${period}` : '')

/** The plan someone asked for in a link, or null. Free is nothing to buy. */
export const askedPlan = (raw: string | null | undefined): MeteredPlan | null => (isMeteredPlan(raw) && raw !== 'free' ? raw : null)
export const askedPeriod = (raw: string | null | undefined): BillingPeriod | null => (raw === 'month' || raw === 'year' ? raw : null)

/**
 * The page with the steps. `pay`: go straight on to the payment page, for someone who just
 * signed in. `back`: they came back from it without paying.
 */
export const buyPath = (plan: MeteredPlan, period?: BillingPeriod | null, then?: 'pay' | 'back'): string =>
  `/upgrade?plan=${plan}${period ? `&period=${period}` : ''}${then === 'pay' ? '&checkout=1' : then === 'back' ? '&back=1' : ''}`

/** The pricing page with the pop-up open, after going back from the payment page. */
export const pricingBackPath = ({ plan, period }: Buy): string => `/pricing?buy=${plan}&period=${period}&back=1`

/** What someone is buying, from the address they go to after signing up. Null when it isn't a purchase. */
export function readBuyPath(path: string): Buy | null {
  const [page, query = ''] = path.split('?')
  const params = new URLSearchParams(query)
  const plan = page === '/upgrade' ? askedPlan(params.get('plan')) : null
  return plan && { plan, period: askedPeriod(params.get('period')) ?? DEFAULT_PERIOD }
}

/** What a year costs less than twelve months, in whole percent, never rounded up. */
export const yearSaving = (plan: MeteredPlan): number => Math.floor((1 - priceOf(plan) / (priceOf(plan, 'month') * 12)) * 100)
/** The smallest of those savings, so it is true next to every paid plan. */
export const LEAST_SAVING = Math.min(...YEARLY_PLANS.map(yearSaving))

/** The ticked lines under each way of paying. `today`: what someone who already pays is charged now. */
export function choicePoints(plan: MeteredPlan, period: BillingPeriod, { noLimit = false, today = null }: { noLimit?: boolean; today?: string | null } = {}): string[] {
  return [
    ...(today ? [today] : []),
    noLimit ? 'No view limit for you'
      : period === 'year' ? `One total of ${formatViewsTiny(includedViews(plan))} views for the year`
        : `${formatViewsShort(includedViews(plan, 'month'))} views each month`,
    // The first sentence says it; the rest is in the questions on the pricing page.
    REFUND_LINE[period].split('.')[0],
  ]
}

/**
 * What the account had when it left for the payment page, kept in this tab. "Nothing was charged"
 * is only true while that is still what it has, and the success page takes the note away.
 */
export const LEFT_NOTE = 'buy-left-with'
export const planNote = ({ usage }: UsageAnswer): string => `${usage?.planTier}/${usage?.billing}`
// Some browsers refuse storage in private windows: then the line just doesn't show.
export const noteLeaving = (answer: UsageAnswer): void => { try { sessionStorage.setItem(LEFT_NOTE, planNote(answer)) } catch { /* no storage */ } }
export const leftNote = (): string | null => { try { return sessionStorage.getItem(LEFT_NOTE) } catch { return null } }

export type Offer =
  | { kind: 'choose'; periods: BillingPeriod[]; /** Already pays for a plan, so today's price is not the plan's. */ moving: boolean; noLimit: boolean; today: Partial<Record<BillingPeriod, string>> }
  | { kind: 'no'; title: string; body: string; link: { href: string; label: string } | null }

/** Can this account buy the plan, and how? The same rules as openCheckout in lib/plan-checkout.ts, which has the last word. */
export function offerFor({ access, ownerName, usage }: UsageAnswer, plan: MeteredPlan, now: Date = new Date()): Offer {
  const no = (title: string, body: string, href?: string, label = ''): Offer => ({ kind: 'no', title, body, link: href ? { href, label } : null })
  if (access !== 'owner' || !usage) return no('Ask the workspace owner', `This workspace runs on ${ownerName || 'its owner'}'s plan, so only they can change it. To buy for yourself, switch to your own workspace.`)
  const both: BillingPeriod[] = ['month', 'year']
  if (usage.planTier === 'pro_lifetime' || usage.planTier === 'pro') {
    return isBusiness(plan)
      ? { kind: 'choose', periods: both, moving: false, noLimit: true, today: {} }
      : no('You own Pro for life', 'You have no view limit, and you keep everything you bought.', '/upgrade', 'See your yearly offer')
  }
  const { plan: has, billing } = usage
  if (!has) return no('You have a custom plan', 'Email support@cookie-banner.ca and a person will change it for you.')
  if (has === 'free') return { kind: 'choose', periods: both, moving: false, noLimit: false, today: {} }
  if (usage.ends) return no(`Your plan ends on ${longDay(usage.ends.on)}`, 'Turn it back on first, then change it.', '/dashboard/billing', 'Go to billing')
  const steps = PLAN_ORDER.indexOf(plan) - PLAN_ORDER.indexOf(has)
  if (steps < 0 || (steps === 0 && billing !== 'month')) return no(`You have ${planLabelFor(has)}`, steps < 0 ? `It's bigger than ${PLAN_SETTINGS[plan].name}.` : "That's the plan you picked.", '/upgrade', 'See all plans')

  const today: Partial<Record<BillingPeriod, string>> = {}
  const move = steps > 0 ? moveUpFor(usage, plan, now) : null
  if (move) today[billing ?? 'year'] = `${sentence(moveUpPrice(move))} today, for the rest of your ${billing ?? 'year'}`
  if (billing === 'month') today.year = `${sentence(moveUpPrice(toYearly(has, plan, usage.period, isoDay(now))))} today, less what's left of your month`
  return { kind: 'choose', periods: billing === 'month' ? (steps > 0 ? both : ['year']) : ['year'], moving: true, noLimit: usage.ownsLifetime, today }
}

const sentence = (words: string) => words.replace(/^./, (c) => c.toUpperCase())
