import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { send } = vi.hoisted(() => ({ send: vi.fn() }))
vi.mock('resend', () => ({ Resend: class { emails = { send } } }))

// Made up. The real one is only ever in the environment.
const ADDRESS = '1 Example Street, Sampletown'
const UNSUBSCRIBE = 'Reply with "unsubscribe".'
const usage = {
  plan: 'free', billing: 'month', used: 900, about: false, resetsOn: '2027-05-01', banners: [{}],
  period: { kind: 'month', start: '2027-04-01', paid: false }, topups: [], monthlyPace: null,
  limit: { included: 1000, left: 100, topupLeft: 0, status: 'near', stopsAt: null, runsOutOn: null, next: { kind: 'topup' } },
} as any

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('BUSINESS_ADDRESS', ADDRESS)
  vi.stubEnv('RESEND_API_KEY', 're_test')
  send.mockReset().mockResolvedValue({ error: null })
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('the foot of an email', () => {
  it('has our name, the address and the site', async () => {
    const { footerLines } = await import('./email-footer')
    expect(footerLines()).toEqual([`Cookie Banner, ${ADDRESS}`, 'www.cookie-banner.ca'])
  })

  it('leaves the address out when there is none, warns once, and still sends', async () => {
    vi.stubEnv('BUSINESS_ADDRESS', '  ')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { sendWelcomeEmail } = await import('./email')
    expect(await sendWelcomeEmail('a@example.com', 'Ada', 'banner')).toBe(true)
    expect(await sendWelcomeEmail('b@example.com', 'Ada', 'banner')).toBe(true)
    expect(send.mock.calls[0][0].html).toContain('www.cookie-banner.ca')
    expect(send.mock.calls[0][0].html).not.toContain('Cookie Banner, ')
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('is on welcome, team invitation and data request emails, with no unsubscribe', async () => {
    const { sendWelcomeEmail, sendTeamInvitationEmail, sendDSARDeadlineReminder } = await import('./email')
    await sendWelcomeEmail('a@example.com', 'Ada', 'banner')
    await sendTeamInvitationEmail('a@example.com', 'Ada', 'Acme', 'https://example.com/i')
    await sendDSARDeadlineReminder('a@example.com', 'request-1', 3, 'b@example.com')
    expect(send).toHaveBeenCalledTimes(3)
    for (const [mail] of send.mock.calls) {
      expect(mail.html).toContain(`Cookie Banner, ${ADDRESS}<br>www.cookie-banner.ca`)
      expect(mail.html).not.toContain('unsubscribe')
      expect(mail.headers).toBeUndefined()
    }
  })

  it('is on the emails about views, which can be stopped by replying', async () => {
    const plans = await import('./plan-emails')
    const stopped = { ...usage, limit: { ...usage.limit, left: 0, status: 'stopped' } }
    const paid = { ...stopped, plan: 'pro_annual', period: { kind: 'year', start: '2026-05-01', paid: true } }
    const mails = [
      plans.nearEmail(usage), plans.usedUpEmail(stopped, '2027-04-20T00:00:00Z'), plans.stoppedEmail(stopped),
      plans.yearUsedUpEmail(paid), plans.yearUsedUpEmail(paid, null, true),
      plans.limitsStartEmail('free', '2027-05-01', 900), plans.limitsStartEmail('pro_annual', '2027-05-01', 900),
    ]
    for (const mail of mails) {
      expect(mail.text).toContain(UNSUBSCRIBE)
      expect(mail.text).toContain(`Cookie Banner, ${ADDRESS}\nwww.cookie-banner.ca`)
      expect(mail.html).toContain('Reply with &quot;unsubscribe&quot;.')
      expect(mail.html).toContain(`Cookie Banner, ${ADDRESS}<br>www.cookie-banner.ca`)
      expect(mail.headers).toEqual({ 'List-Unsubscribe': '<mailto:support@cookie-banner.ca?subject=unsubscribe>' })
    }
    const [free, yearly] = mails.slice(-2)
    expect(free.text).toContain('you can stop using us at no cost')
    expect(yearly.text).toContain('you can cancel in Billing before that day, at no cost')
  })

  it('on the monthly report has the off link and no second way to stop', async () => {
    vi.stubEnv('NEXTAUTH_SECRET', 'test-secret')
    const { monthReportEmail } = await import('./plan-emails')
    const mail = monthReportEmail({ ...usage, plan: null, limit: null }, { month: '2027-03-01', views: 5, about: false, before: null, share: null, shareBefore: null, banners: [], moreBanners: 0, soFar: null }, 'account-1')
    expect(mail.text).toContain('Turn it off: ')
    expect(mail.text).toContain(`Cookie Banner, ${ADDRESS}`)
    expect(mail.text).not.toContain(UNSUBSCRIBE)
    expect(mail.html).not.toContain('Reply with')
    expect(Object.values(mail.headers!).join()).not.toContain('mailto:')
  })
})

describe('the cookie scan report', () => {
  it('ends with our name and address', async () => {
    const { buildScannerReportEmailHtml, buildScannerReportText } = await import('./cookie-scanner-report')
    const report = { url: 'https://example.com', timestamp: '2027-04-01T00:00:00Z', cookies: [], compliance: {}, recommendations: [], overallGrade: 'A', overallScore: 90, scanMethod: 'static' } as any
    expect(buildScannerReportText(report).endsWith(`Cookie Banner, ${ADDRESS}\nwww.cookie-banner.ca`)).toBe(true)
    expect(buildScannerReportEmailHtml(report)).toContain(`Cookie Banner, ${ADDRESS}<br>www.cookie-banner.ca`)
  })
})
