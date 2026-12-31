/**
 * The plans and payments part of the Terms, shown once the new pricing is on. NOT APPROVED YET.
 * It says what lib/usage-job.ts, lib/plan-moves.ts, lib/plan-checkout.ts and lib/billing.ts do:
 * change those, change this. Numbers come from the settings.
 */
import type { ReactNode } from 'react'
import { VIEW_EXPLAINED } from '@/lib/plan-copy'
import { GRACE_DAYS, LOYALTY_YEARLY_USD, NOTICE_DAYS, REFUND_LINE, TOPUP_USD, formatUsd } from '@/lib/plan-settings'

const link = 'text-blue-600 hover:underline'
const support = <a href="mailto:support@cookie-banner.ca" className={link}>support@cookie-banner.ca</a>
const pack = formatUsd(TOPUP_USD)

/** Emailed before a price goes up for someone who already pays. A promise of its own, apart from NOTICE_DAYS for view limits. */
const PRICE_NOTICE_DAYS = 30

/** What happens to a bill that isn't paid. True whether Stripe ends the plan after its last try or leaves it for us to end. */
const UNPAID: ReactNode[] = [
  <>If a payment fails, we may try your card again. You keep your plan and your banner keeps running in the meantime. You can pay the bill or change your card in Billing. While a bill is open, you can't change or cancel your plan there. To cancel without paying it, email {support}.</>,
  'If the bill for a renewal stays unpaid, we may end your plan. You then have what you would have if you had cancelled. For most people that is Free. If you would keep Pro after cancelling (see "Customers from before these plans" below), you keep it here too.',
  "We don't delete your banners when a plan ends. If you go to Free, they keep running with the Free view limit and a \"Powered by\" link, and paid features, such as rules by location, stop working.",
]

const termsFor = (launch: string): [string, ReactNode[]][] => [
  ['Plans and prices', [
    <>Free costs nothing. Starter, Pro and Business are paid by the month or by the year, in US dollars, before tax. They renew, and we charge your card, every month or every year until you cancel. Current prices and views are on our <a href="/pricing" className={link}>pricing page</a>.</>,
  ]],
  ['If a price goes up', [
    `If we raise the price of a plan you already pay for, we email you at least ${PRICE_NOTICE_DAYS} days before the new price applies to you. The email says the old price, the new price and the date.`,
    'The new price never applies to a month or year you have already paid for. It starts at a renewal, never in between. You can cancel before that at no cost, and you keep your plan until the time you paid for ends.',
  ]],
  ['Banner views', [
    `${VIEW_EXPLAINED} All banners in the workspaces you own share one total. On busy sites we count a sample, so the number is close but not exact.`,
    'Free gives you views for each calendar month (UTC). A plan paid by the month gives you views for each billing month. A plan paid by the year gives you one total for the billing year, to use in any month. Views in your plan that you don\'t use don\'t carry over.',
  ]],
  ['When your views run out', [
    `On a paid plan, your banner keeps running and we don't charge you for going over. We ask you to add views or move up a plan. If you stay far above your views, we may contact you.`,
    `On Free, we email you, and your banner stops ${GRACE_DAYS} days after that email, unless your views start again first. It comes back when the next month starts, when you add views, or when you move to a paid plan. While it is stopped, visitors aren't asked for consent and scripts you added in our builder don't load. Other tracking on your site may run without consent. You are responsible for your site during that time.`,
  ]],
  ['Extra views', [
    `You can add views for ${pack} a pack while your plan has a view limit. It is one payment, not a subscription. How many views you get depends on the plan you have when you buy, and is on our pricing page.`,
    'Extra views are used only after the views in your plan. They don\'t expire, and you keep them when you change plan or go to Free. They are gone if your account is deleted.',
  ]],
  ['Changing your plan', [
    'Moving up: you pay the difference between the two plans for the rest of your month or year, and get the difference in views for the same days. The bigger plan starts once that is paid. Until then you keep the plan you have.',
    'Moving down: the smaller plan starts when the month or year you paid for ends.',
    'From monthly to yearly: a new year, with its full total of views, starts that day once it is paid. The unused part of your month comes off the price. From yearly to monthly: this starts when your year ends. If your yearly price has a discount, email us for this.',
  ]],
  ['Cancelling and failed payments', [
    'You can cancel any time in Billing, in your account. You keep your plan until the month or year you paid for ends, and then your account goes to Free. If a change to your plan is waiting to start, call that off first.',
    ...UNPAID,
    'If you delete your account, your plan ends right away and the rest of it isn\'t refunded. If you want a refund you can get under the rules below, email us before you delete it.',
  ]],
  ['Refunds', [
    <>Yearly plans: email {support} within 30 days after the day you start your yearly plan, and we refund everything you paid for it. Going from monthly to yearly starts a yearly plan. Your plan ends when we refund it, and your account goes to Free.</>,
    'After those 30 days we don\'t refund yearly plans. That includes renewals and what you paid to move up. You can still cancel, so it doesn\'t renew again.',
    `Monthly plans: ${REFUND_LINE.month.replace(/^C/, 'c')} We don't refund the month that is running.`,
    'Extra views: email us within 30 days of buying them and we refund the part you haven\'t used.',
    'If the law where you live gives you more refund rights, you keep those.',
  ]],
  ['Customers from before these plans', [
    `If you bought Pro for life, you keep everything you bought, with no view limit. That stays true if you also pay for Pro or Business. Yearly Pro is ${formatUsd(LOYALTY_YEARLY_USD)} a year for you, by the year only. If you cancel a plan you added, or we refund it, you go back to the Pro you bought.`,
    `If you paid for Pro before ${launch}, the 30-day refund you were promised then still applies to that payment.`,
    `If you had a yearly plan before ${launch} and you cancel it, you keep Pro with no view limit, but not the features we add later. This doesn't apply if you moved to Starter, or if we refund the plan.`,
    `If your account or yearly plan is from before ${launch}, a view limit starts only after we have emailed you at least ${NOTICE_DAYS} days ahead. If you go from Free to a paid plan, or move to Starter, after that date, its limit applies right away.`,
  ]],
]

/** `launch`: the day the new plans went on sale, in words. */
export const PlanTerms = ({ launch }: { launch: string }) => (
  <section id="plans" className="mb-8 scroll-mt-6">
    <h2 className="text-2xl font-semibold text-gray-900 mb-4">14. Plans, Views and Payments</h2>
    {termsFor(launch).map(([title, paragraphs]) => (
      <div key={title} className="mb-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
        {paragraphs.map((paragraph, i) => <p key={i} className="text-gray-600 mb-3">{paragraph}</p>)}
      </div>
    ))}
  </section>
)
