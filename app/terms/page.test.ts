import { renderToStaticMarkup } from 'react-dom/server'
import { JSDOM } from 'jsdom'
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GRACE_DAYS, PLAN_SETTINGS, REFUND_LINE, YEARLY_PLANS } from '@/lib/plan-settings'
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
  it.each(['', '2999-01-01'])('stay as they were while the new pricing is off (%j)', (from) => {
    const { text, numbers } = show(from)
    expect(text).toContain('Last updated: September 21, 2026')
    expect(text).toContain('legal compliance. Pro plans include a 30-day money-back guarantee: email')
    expect(text).not.toContain('Plans, Views and Payments')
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
})
