/** @vitest-environment jsdom */
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TrafficBox } from '@/components/pricing/traffic-box'
import { POST } from '@/app/api/traffic-estimate/route'

/** The box in a page, asking the real route. */
describe('the traffic box', () => {
  let page: HTMLElement
  let root: Root
  const onPlan = vi.fn()

  beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubEnv('NEW_PRICING_FROM', '2026-01-01')
    window.matchMedia = (() => ({ matches: true })) as unknown as typeof window.matchMedia
    vi.stubGlobal('fetch', (_: string, init: RequestInit) =>
      POST(new Request('http://localhost/api/traffic-estimate', { method: 'POST', body: init.body }) as Parameters<typeof POST>[0]))
    onPlan.mockClear()
    page = document.body.appendChild(document.createElement('div'))
    root = createRoot(page)
    await act(async () => root.render(createElement(TrafficBox, { onPlan })))
  })
  afterEach(async () => {
    await act(async () => root.unmount())
    page.remove()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  const says = () => page.querySelector('[role=status]')!.textContent
  const choices = () => Array.from(page.querySelectorAll('label')).filter((label) => label.querySelector('[type=radio]'))
  const tap = (label: string) => act(async () => choices().find((choice) => choice.textContent === label)!.click())
  const press = (label: string) => act(async () => Array.from(page.querySelectorAll('button')).find((button) => button.textContent === label)!.click())
  async function analyze(domain: string) {
    const input = page.querySelector<HTMLInputElement>('[name=domain]')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, domain)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => { page.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
    await act(() => vi.waitFor(() => expect(says()).not.toMatch(/^(Checking)?$/)))
  }

  it('names a plan for a site in the list', async () => {
    await analyze('wikipedia.org')
    expect(says()).toBe('Business is the closest. Over 6 million views a month, our best guess.')
    expect(onPlan).toHaveBeenLastCalledWith('business_max', 'Fits your site')
    expect(choices()).toHaveLength(0)
  })

  it("claims nothing about a site it doesn't know, and asks for the visitors", async () => {
    await analyze('no-such-bakery-42.example')
    expect(says()).toBe("We have no numbers for that site. How many visitors a month?")
    expect(onPlan).not.toHaveBeenCalled()

    expect(page.textContent).toContain('Where do I find this?')
    expect(document.body.textContent).not.toContain('Google Analytics')

    await tap('Up to 10,000')
    expect(says()).toBe('Starter fits up to about 10,000 visitors a month.')
    expect(onPlan).toHaveBeenLastCalledWith('starter', 'Fits your visitors')
  })

  it('starts on Free for "Not sure"', async () => {
    await press('Pick visitors')
    expect(says()?.trim()).toBe('How many visitors a month?')
    await tap('Not sure')
    expect(says()).toBe('Start on Free. We count your real views and email you if you need more.')
    expect(onPlan).toHaveBeenLastCalledWith('free', 'Start here')

    await press('Use a domain')
    expect(onPlan).toHaveBeenLastCalledWith(null)
  })

  it("asks for the visitors when the check doesn't work", async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')))
    await analyze('wikipedia.org')
    expect(says()).toBe("We couldn't check that just now. How many visitors a month?")
  })

  it('moves the keyboard to the question, unless it already went elsewhere', async () => {
    const frame = () => act(() => new Promise<void>((done) => requestAnimationFrame(() => done())))
    const elsewhere = page.parentElement!.appendChild(document.createElement('button'))
    vi.stubGlobal('fetch', async () => { elsewhere.focus(); return Response.json({ plan: null }) })
    await analyze('no-such-bakery-42.example')
    await frame()
    expect(document.activeElement).toBe(elsewhere)
    elsewhere.remove()

    await press('Use a domain')
    await press('Pick visitors')
    await frame()
    expect(document.activeElement?.tagName).toBe('FIELDSET')
  })

  it('keeps asking for a domain when what was typed is not one', async () => {
    await analyze('my bakery')
    expect(says()).toBe('Enter a domain like yoursite.com.')
    expect(choices()).toHaveLength(0)
  })
})
