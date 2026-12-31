// @vitest-environment jsdom
/** The steps for buying a plan, as someone clicks through them. */
import { createElement as h, act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { BuyFlow } from '@/components/pricing/buy-flow'
import { LEFT_NOTE } from './buy-flow'
import { EMAIL_TAKEN } from './signup-form'

const auth = vi.hoisted(() => ({ status: 'unauthenticated', signIn: vi.fn() }))
vi.mock('next-auth/react', () => ({ useSession: () => ({ status: auth.status }), signIn: auth.signIn }))
vi.mock('posthog-js', () => ({ default: { init: vi.fn(), opt_in_capturing: vi.fn(), set_config: vi.fn(), has_opted_in_capturing: () => true, capture: vi.fn(), identify: vi.fn(), reset: vi.fn(), get_distinct_id: () => '01900000-0000-7000-8000-000000000000', get_session_id: () => 's' } }))

let root: Root
let page: HTMLElement
let answers: Record<string, { status: number; body: unknown }>
let sent: { url: string; body: any }[]
const free = { status: 'ready', retry: vi.fn(), answer: { access: 'owner', ownerName: null, usage: { planTier: 'free', plan: 'free', billing: null } } }
let usage: any

const show = (props: Record<string, unknown> = {}) => act(async () => root.render(h(BuyFlow, { plan: 'starter', usage, ...props } as any)))
const button = (label: string) => Array.from(page.querySelectorAll('button')).find((b) => b.textContent === label)!
const press = (label: string) => act(async () => button(label).click())
const type = (id: string, value: string) => act(async () => {
  const input = page.querySelector<HTMLInputElement>(`#buy-${id}`)!
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
})
const fill = async () => {
  await type('name', 'Ann')
  await type('email', 'ann@example.com')
  await type('password', 'Abcdefg1')
  await act(async () => page.querySelector<HTMLElement>('#buy-terms')!.click())
}
const to = (path: string) => sent.filter(({ url }) => url === path).map(({ body }) => body)
const CHECKOUT = '/api/upgrade/checkout'

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubEnv('NEXT_PUBLIC_POSTHOG_KEY', 'key')
  auth.status = 'unauthenticated'
  auth.signIn.mockReset()
  usage = { ...free, status: 'loading' }
  sent = []
  sessionStorage.clear()
  // The payment page can't open in a test: an address in this page is as far as it goes.
  answers = { [CHECKOUT]: { status: 200, body: { url: '#stripe' } }, '/api/auth/register': { status: 200, body: { user: { id: 'u1' } } } }
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: any) => {
    sent.push({ url, body: JSON.parse(init.body) })
    return new Response(JSON.stringify(answers[url].body), { status: answers[url].status })
  }))
  window.history.replaceState(null, '', '/')
  page = document.body.appendChild(document.createElement('div'))
  root = createRoot(page)
})
afterEach(async () => {
  await act(async () => root.unmount())
  page.remove()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})
const signsIn = () => auth.signIn.mockImplementation(async () => {
  auth.status = 'authenticated'
  usage = free
  return { ok: true }
})

it('a new customer: picks monthly, makes an account, and goes straight to paying for that', async () => {
  signsIn()
  const onPeriod = vi.fn()
  await show({ onPeriod })
  const radios = page.querySelectorAll<HTMLInputElement>('input[type=radio]')
  expect(Array.from(radios).map((r) => [r.value, r.checked])).toEqual([['month', false], ['year', true]])
  await act(async () => radios[0].click())
  expect(onPeriod).toHaveBeenCalledWith('month')
  await press('Continue')
  expect(page.textContent).toContain('$6 USD a month')
  await fill()
  await press('Continue to payment')
  await show({ onPeriod })
  expect(to('/api/auth/register')).toEqual([{ name: 'Ann', email: 'ann@example.com', password: 'Abcdefg1' }])
  expect(to(CHECKOUT)).toEqual([{ plan: 'starter', period: 'month' }])
  expect(page.textContent).toContain('Opening the payment page')
  expect(page.querySelector('input')).toBeNull()
})

it('uses the sign-up rules: every problem is tied to its field, and nothing is sent', async () => {
  await show()
  await press('Continue')
  await press('Continue to payment')
  for (const id of ['name', 'email', 'password', 'terms']) {
    const field = page.querySelector(`#buy-${id}`)!
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(page.querySelector(`#${field.getAttribute('aria-describedby')!.split(' ')[0]}`)!.textContent).not.toBe('')
  }
  expect(sent).toEqual([])
})

it('an email with an account: asks for its password right there, and keeps the plan', async () => {
  answers['/api/auth/register'] = { status: 400, body: { error: EMAIL_TAKEN } }
  await show({ plan: 'business_max', inPopup: true })
  await press('Continue')
  await fill()
  await press('Continue to payment')
  expect(page.textContent).toContain('You already have an account')
  expect(page.querySelector<HTMLInputElement>('#buy-email')!.value).toBe('ann@example.com')
  expect(page.querySelector<HTMLInputElement>('#buy-password')!.value).toBe('')
  expect(button('Forgot password?')).toBeTruthy()

  auth.signIn.mockResolvedValue({ ok: false, error: 'CredentialsSignin' })
  await type('password', 'wrong')
  await press('Continue to payment')
  expect(page.querySelector('[role=alert]')!.textContent).toContain('Invalid email or password')
  expect(to(CHECKOUT)).toEqual([])

  signsIn()
  await type('password', 'right')
  await press('Continue to payment')
  await show({ plan: 'business_max', inPopup: true })
  expect(to(CHECKOUT)).toEqual([{ plan: 'business_max', period: 'year', from: 'pricing' }])
  expect(window.location.search).toBe('?buy=business_max&period=year&back=1')
})

it('Google comes back to the same plan and period', async () => {
  auth.signIn.mockResolvedValue(undefined)
  await show({ plan: 'pro_annual', period: 'month' })
  await press('Continue')
  await press('Continue with Google')
  expect(auth.signIn).toHaveBeenCalledWith('google', { callbackUrl: '/upgrade?plan=pro_annual&period=month&checkout=1' })
})

it('back from signing in: only "Opening the payment page", never the choice', async () => {
  auth.status = 'loading'
  await show({ period: 'month', pay: true })
  expect(page.textContent).toContain('Opening the payment page')
  auth.status = 'authenticated'
  await show({ period: 'month', pay: true })
  expect(page.textContent).toContain('Opening the payment page')
  usage = free
  await show({ period: 'month', pay: true })
  expect(page.textContent).toContain('Opening the payment page')
  expect(to(CHECKOUT)).toEqual([{ plan: 'starter', period: 'month' }])
})

it('signed in: no form. A failed payment page says so and can be tried again', async () => {
  auth.status = 'authenticated'
  usage = free
  answers[CHECKOUT] = { status: 500, body: { error: 'Nothing was charged. Please try again.' } }
  await show()
  await press('Continue to payment')
  expect(page.querySelector('[role=alert]')!.textContent).toContain('Nothing was charged')
  answers[CHECKOUT] = { status: 200, body: { url: '#stripe' } }
  await press('Try again')
  expect(to(CHECKOUT)).toHaveLength(2)
  expect(page.textContent).toContain('Opening the payment page')
})

it('someone who turns out to pay already sees what it costs today, and is not sent on', async () => {
  auth.status = 'authenticated'
  usage = { ...free, answer: { ...free.answer, usage: { planTier: 'starter', plan: 'starter', billing: 'year', limit: { included: 1 }, period: { kind: 'year', paid: true, start: '2026-01-01', end: '2999-01-01' }, ends: null } } }
  await show({ plan: 'business', period: 'year', pay: true })
  expect(sent).toEqual([])
  expect(page.querySelector('input[type=radio]')).toBeNull()
  expect(page.textContent).toContain('today, for the rest of your year')
})

it('back from the payment page: says nothing was charged, with the pick still there', async () => {
  auth.status = 'authenticated'
  usage = free
  sessionStorage.setItem(LEFT_NOTE, 'free/null')
  await show({ period: 'month', back: true })
  expect(page.textContent).toContain('Nothing was charged')
  expect(page.querySelector<HTMLInputElement>('input[value=month]')!.checked).toBe(true)
})

it('never says nothing was charged to someone who paid and then went back', async () => {
  auth.status = 'authenticated'
  usage = { ...free, answer: { ...free.answer, usage: { planTier: 'starter', plan: 'starter', billing: 'month', limit: null, period: { kind: 'month', paid: true, start: '2026-01-01', end: '2999-01-01' }, ends: null } } }
  sessionStorage.setItem(LEFT_NOTE, 'free/null')
  await show({ period: 'month', back: true })
  expect(page.textContent).not.toContain('Nothing was charged')
  // The success page took the note away, and the account may not have the plan yet.
  usage = free
  sessionStorage.removeItem(LEFT_NOTE)
  await act(async () => root.render(null))
  await show({ period: 'month', back: true })
  expect(page.querySelectorAll('input[type=radio]')).toHaveLength(2)
  expect(page.textContent).not.toContain('Nothing was charged')
})

it('two quick presses open one payment page', async () => {
  auth.status = 'authenticated'
  usage = free
  await show()
  await act(async () => { button('Continue to payment').click(); button('Continue to payment').click() })
  expect(to(CHECKOUT)).toHaveLength(1)
})

it('what was typed never reaches analytics or recordings', async () => {
  signsIn()
  document.cookie = `cookie_consent=${encodeURIComponent('{"analytics":true}')}; path=/`
  const { default: posthog } = await import('posthog-js')
  const { startPostHog } = await import('@/lib/analytics')
  await act(async () => startPostHog())
  vi.mocked(posthog.capture).mockClear()
  await show()
  await press('Continue')
  expect(page.querySelector('form')!.closest('.ph-no-capture.sentry-block')).toBeTruthy()
  await fill()
  await press('Continue to payment')
  const told = JSON.stringify([vi.mocked(posthog.capture).mock.calls, vi.mocked(posthog.identify).mock.calls])
  expect(told).toContain('signup_started')
  for (const typed of ['Ann', 'ann@example.com', 'Abcdefg1']) expect(told).not.toContain(typed)
  document.cookie = 'cookie_consent=; Max-Age=0; path=/'
})
