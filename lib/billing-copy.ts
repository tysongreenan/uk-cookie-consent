/** What the billing page says, from Stripe's side (Billing) and ours (UsageSummary). */
import type { Billing, Card, Money } from '@/lib/billing'
import { PLAN_SETTINGS, formatUsd, formatViews, planLabelFor, priceOf, type MeteredPlan } from '@/lib/plan-settings'
import type { UsageSummary } from '@/lib/plan-usage'
import type { Offer } from '@/lib/stripe-plans'
import { afterEndLine, dayAndYear, formatCount, limitWords, noLimitLine, paysWords } from '@/lib/usage-copy'

type Plan = NonNullable<Billing['plan']>

/** "$99", "$104.94". */
export const money = ({ cents, currency }: Money): string =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency, minimumFractionDigits: cents % 100 ? 2 : 0 })

/** Where the plan they have comes from: Stripe bills it, a person set it up, it was bought once, or it costs nothing. */
export function kindOf(usage: UsageSummary, billing: Billing | null): 'free' | 'lifetime' | 'by hand' | 'billed' | 'unknown' {
  if (usage.planTier === 'free') return 'free'
  if (usage.planTier === 'pro_lifetime' || usage.planTier === 'pro') return 'lifetime'
  if (!billing) return usage.plan ? 'unknown' : 'by hand'
  return billing.plan ? 'billed' : 'by hand'
}

export const planName = (usage: UsageSummary): string =>
  usage.plan ? planLabelFor(usage.plan) : usage.planTier === 'pro_lifetime' || usage.planTier === 'pro' ? 'Pro, bought once' : 'Custom plan'

/** Stripe has another plan or way of paying than we do: a payment is on its way here, or wasn't made. */
export const isBehind = (usage: UsageSummary, plan: Plan | null): boolean =>
  Boolean(plan?.offer && usage.plan && usage.plan !== 'free' && (plan.offer.plan !== usage.plan || plan.offer.period !== usage.billing) && !(usage.ownsLifetime && plan.offer.plan === 'starter'))

/** "$99 USD a year". What Stripe charges, or the settings when it can't say. Null for a custom plan nobody bills. */
export function priceLine(usage: UsageSummary, plan: Plan | null): string | null {
  if (usage.planTier === 'free' || !plan?.price || isBehind(usage, plan)) return usage.plan ? paysWords(usage) : null
  return `${money(plan.price)} ${plan.price.currency.toUpperCase()} a ${plan.price.every}`
}

export function nextLine({ next }: Plan): string | null {
  if (!next) return null
  const note = next.why === 'tax' ? ', with tax' : next.why === 'credit' ? ', less your credit' : ''
  return `${money(next)} on ${dayAndYear(next.on)}${note}`
}

const BRANDS: Record<string, string> = { amex: 'American Express', diners: 'Diners Club', jcb: 'JCB', unionpay: 'UnionPay', eftpos_au: 'Eftpos' }
export const cardName = ({ brand, last4 }: Card): string =>
  `${BRANDS[brand] ?? brand.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())}${last4 ? ` ending in ${last4}` : ''}`
export function cardExpiry({ last4, month, year }: Card, now: Date = new Date()): { text: string; expired: boolean } | null {
  if (!last4) return null
  const expired = Date.UTC(year, month, 1) <= now.getTime()
  return { text: `${expired ? 'Expired' : 'Expires'} ${String(month).padStart(2, '0')}/${year}`, expired }
}

export function viewsLine(usage: UsageSummary): { main: string; more: string | null } {
  const used = `${usage.about ? 'About ' : ''}${formatCount(usage.used, usage.about)}`
  if (usage.limit) return { main: `${used} of ${formatViews(usage.limit.included)} this ${usage.period.kind}`, more: usage.limit.topupLeft ? `${formatViews(usage.limit.topupLeft)} extra views left` : null }
  return { main: `${used} this ${usage.period.kind}`, more: usage.plan ? noLimitLine(usage) : 'No view limit' }
}

const nameOf = (offer: Offer | null): string => (offer ? planLabelFor(offer.plan) : 'another plan')
const have = (usage: UsageSummary) => (usage.plan ? planLabelFor(usage.plan) : 'your plan')

export interface Problem { tone: 'warn' | 'urgent'; title: string; body: string; action: { kind: 'pay'; url: string; label: string } | { kind: 'keep' | 'stay'; label: string } | null }

/** The one thing at the top: money that is owed, then an end, then a change that is waiting. */
export function problemOf(usage: UsageSummary, plan: Plan | null): Problem | null {
  if (plan?.owed) {
    const { owed } = plan
    return {
      tone: 'urgent',
      title: owed.change && isBehind(usage, plan) ? `Moving to ${nameOf(plan.offer)} isn't paid yet` : `Your ${money(owed)} payment didn't go through`,
      body: owed.change && isBehind(usage, plan) ? `You owe ${money(owed)}. Until it's paid, you stay on ${have(usage)}.` : `It was due on ${dayAndYear(owed.on)}. You can pay it with this card or another one.`,
      action: { kind: 'pay', url: owed.url, label: `Pay ${money(owed)}` },
    }
  }
  // Without Stripe, our own notes still know these two.
  if (!plan && usage.paymentDue) return { tone: 'urgent', title: "Your last payment didn't go through", body: 'We can show the bill once Stripe can be reached.', action: null }
  const ends = plan ? plan.ends && { on: plan.ends, then: plan.then } : usage.ends
  if (ends) {
    return {
      tone: 'warn', title: `Your plan ends on ${dayAndYear(ends.on)}`, body: `You won't be charged again. ${afterEndLine(usage, ends.then)}`,
      action: plan ? { kind: 'keep', label: 'Keep my plan' } : null,
    }
  }
  if (plan?.waiting) {
    const { offer, on } = plan.waiting
    const monthly = offer && offer.plan === usage.plan
    return {
      tone: 'warn',
      title: monthly ? `You pay by the ${offer.period} from ${dayAndYear(on)}` : `You move to ${nameOf(offer)} on ${dayAndYear(on)}`,
      body: monthly ? 'Until then nothing changes.' : `Until then you keep ${have(usage)}.${offer && !usage.ownsLifetime ? ` After that you have ${limitWords(offer.plan, offer.period)}.` : ''}`,
      action: { kind: 'stay', label: monthly ? 'Keep paying by the year' : `Stay on ${have(usage)}` },
    }
  }
  return null
}

/** What twelve months cost more than the year. */
export const yearSaves = (plan: MeteredPlan): number => priceOf(plan, 'month') * 12 - priceOf(plan, 'year')

/** The other way of paying, or null when it can't be had now. */
export function switchFor(usage: UsageSummary, plan: Plan | null): { offer: Offer; label: string; why: string } | null {
  if (!plan || !usage.plan || !usage.billing || plan.ends || plan.owed || plan.waiting || isBehind(usage, plan) || !plan.offer) return null
  if (usage.billing === 'month') return { offer: { plan: usage.plan, period: 'year' }, label: 'Pay by the year', why: `${formatUsd(priceOf(usage.plan))} a year. That saves ${formatUsd(yearSaves(usage.plan))}.` }
  // The price for people who own Pro for life is a yearly one.
  if (plan.discounted || (usage.ownsLifetime && usage.plan === 'pro_annual')) return null
  return plan.until ? { offer: { plan: usage.plan, period: 'month' }, label: 'Pay by the month', why: `${formatUsd(priceOf(usage.plan, 'month'))} a month, from ${dayAndYear(plan.until)}.` } : null
}

/** The question before cancelling: the last day, and what comes after it. */
export function cancelWords(usage: UsageSummary, { until, then }: Plan): { title: string; body: string } {
  const title = `Cancel ${usage.plan ? PLAN_SETTINGS[usage.plan].name : 'your plan'}?`
  return { title, body: `You keep it until ${until ? dayAndYear(until) : 'the end of what you paid for'}. ${afterEndLine(usage, then)}` }
}

/** After a step, only when it really happened. */
export function doneLine(step: 'card' | 'cancel' | 'change' | 'keep' | 'stay' | 'pay', usage: UsageSummary, plan: Plan | null): string | null {
  if (step === 'card') return plan?.card ? `Done. From now on we charge your ${cardName(plan.card)}.` : null
  if (step === 'cancel') return plan?.ends ? 'Your plan is cancelled.' : null
  // Paying a bill with another card doesn't save that card for the next one.
  if (step === 'pay') return plan && !plan.owed ? `Paid. Thank you.${plan.card ? ` We still charge your ${cardName(plan.card)} next time.` : ''}` : null
  if (!plan || plan.owed) return null
  if (step === 'keep') return plan.ends ? null : 'Done. Your plan goes on as before.'
  if (step === 'stay') return plan.waiting ? null : 'Done. Nothing changes.'
  if (plan.waiting) return 'Done. Nothing was charged today.'
  return isBehind(usage, plan) ? 'Your plan changes in a few seconds.' : `You're on ${have(usage)}, paid by the ${usage.billing}.`
}

