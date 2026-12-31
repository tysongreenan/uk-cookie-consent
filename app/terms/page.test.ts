import { renderToStaticMarkup } from 'react-dom/server'
import { JSDOM } from 'jsdom'
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GRACE_DAYS, PLAN_SETTINGS, REFUND_LINE, YEARLY_PLANS } from '@/lib/plan-settings'
import { BUSINESS_NAME } from '@/lib/business'
import { tierAfterCancel } from '@/lib/stripe-plans'
import TermsPage from './page'

const show = (from: string) => {
  vi.stubEnv('NEW_PRICING_FROM', from)
  const { document } = new JSDOM(renderToStaticMarkup(createElement(TermsPage))).window
  return {
    text: document.body.textContent!.replace(/\s+/g, ' '),
    numbers: Array.from(document.querySelectorAll('h2'), (h) => parseInt(h.textContent!)),
  }
}
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1)

afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers() })

describe('the Terms', () => {
  it.each(['', '2999-01-01'])('leave out the plan rules while the new pricing is off (%j)', (from) => {
    const { text, numbers } = show(from)
    expect(text).toContain('Last updated: December 31, 2026')
    expect(text).toContain('legal compliance. Pro plans include a 30-day money-back guarantee: email')
    expect(text).not.toContain('Plans, Views and Payments')
    expect(text).not.toContain('section 14')
    expect(numbers).toEqual(upTo(14))
  })

  it('have the plan rules, dated the day the new pricing starts', () => {
    vi.useFakeTimers({ now: new Date('2027-02-03T12:00:00Z') })
    const { text, numbers } = show('2027-02-03')
    expect(text).toContain('Last updated: February 3, 2027')
    expect(text).toContain('If you had a yearly plan before February 3, 2027')
    expect(text).not.toContain('money-back')
    expect(numbers).toEqual(upTo(15))
  })

  it('say the same about refunds and stopping as the pricing page', () => {
    vi.useFakeTimers({ now: new Date('2027-02-03T12:00:00Z') })
    const { text } = show('2027-02-03')
    const days = REFUND_LINE.year.match(/first (\d+) days/)![1]
    expect(text).toContain(`within ${days} days after the day you start your yearly plan`)
    expect(REFUND_LINE.month).not.toMatch(/refund/i)
    // "On a paid plan, your banner keeps running" and "On Free ... stops".
    expect(YEARLY_PLANS.filter((plan) => PLAN_SETTINGS[plan].whenOver === 'stop')).toEqual([])
    expect(PLAN_SETTINGS.free.whenOver).toBe('stop')
    expect(text).toContain(`stops ${GRACE_DAYS} days after that email`)
  })

  it.each(['', '2026-12-31'])('say who runs the site and which law applies, with the new pricing off or on (%j)', (from) => {
    vi.useFakeTimers({ now: new Date('2027-02-03T12:00:00Z') })
    const { text } = show(from)
    expect(BUSINESS_NAME).toBe('Sway Advertising Inc.')
    expect(text).toContain('is run by Sway Advertising Inc., in Toronto, Ontario, Canada.')
    expect(text).toContain('Business: Sway Advertising Inc., Toronto, Ontario, Canada')
    expect(text).toContain('the laws of Ontario and the federal laws of Canada that apply there')
    expect(text).toContain("doesn't take away any right you have under the consumer law where you live")
    expect(text).not.toMatch(/courts of Canada|by the laws of Canada/)
  })

  it('promise notice before a price goes up, and nothing else on the page takes that back', () => {
    vi.useFakeTimers({ now: new Date('2027-02-03T12:00:00Z') })
    const { text } = show('2026-12-31')
    expect(text).toContain('at least 30 days before the new price applies to you')
    expect(text).toContain('The email says the old price, the new price and the date.')
    expect(text).toContain('never applies to a month or year you have already paid for')
    expect(text).toContain('You can cancel before that at no cost')
    expect(text).toContain("This doesn't apply to a price rise on a plan you pay for.")
  })

  it('treat a plan that ends unpaid like a cancelled one, as the webhook does', () => {
    vi.useFakeTimers({ now: new Date('2027-02-03T12:00:00Z') })
    const { text } = show('2026-12-31')
    expect(text).toContain('You keep your plan and your banner keeps running in the meantime.')
    expect(text).toContain('If the bill for a renewal stays unpaid, we may end your plan.')
    expect(text).toContain("We don't delete your banners when a plan ends.")
    expect(text).toContain('You then have what you would have if you had cancelled.')
    expect(text).toContain('If you had a yearly plan before December 31, 2026 and you cancel it, you keep Pro with no view limit')
    // An old yearly plan has no note on it: ending it, for whatever reason, leaves Pro. A plan sold now leaves Free.
    expect(tierAfterCancel({}, 'pro_annual')).toBe('pro_lifetime')
    expect(tierAfterCancel({ cancelTo: 'free' }, 'pro_annual')).toBe('free')
  })
})
