/** @vitest-environment jsdom */
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TrafficBox } from '@/components/pricing/traffic-box'

describe('the traffic box', () => {
  let page: HTMLElement
  let root: Root
  const onPlan = vi.fn()

  beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    onPlan.mockClear()
    page = document.body.appendChild(document.createElement('div'))
    root = createRoot(page)
    await act(async () => root.render(createElement(TrafficBox, { onPlan })))
  })
  afterEach(async () => {
    await act(async () => root.unmount())
    page.remove()
    vi.unstubAllGlobals()
  })

  const says = () => page.querySelector('[role=status]')!.textContent
  const tap = (label: string) => act(async () => Array.from(page.querySelectorAll('label')).find((choice) => choice.textContent === label)!.click())

  it('asks for the visitors straight away, with nothing to type in and no other way to answer', () => {
    expect(page.querySelector('h2')!.textContent).toBe('How many visitors a month?')
    expect(page.textContent!.match(/How many visitors/g)).toHaveLength(1)
    expect(page.querySelectorAll('input[type=radio]')).toHaveLength(6)
    expect(page.querySelectorAll('input:not([type=radio]), textarea')).toHaveLength(0)
    expect(Array.from(page.querySelectorAll('button'), (button) => button.textContent)).toEqual(['Where do I find this?'])
    expect(document.activeElement).toBe(document.body)
    expect(says()).toBe('')
    expect(onPlan).not.toHaveBeenCalled()
  })

  it.each([
    ['Up to 1,000', 'free', 'Fits your visitors', 'Free fits up to about 1,000 visitors a month.'],
    ['Up to 10,000', 'starter', 'Fits your visitors', 'Starter fits up to about 10,000 visitors a month.'],
    ['Up to 250,000', 'pro_annual', 'Fits your visitors', 'Pro fits up to about 250,000 visitors a month.'],
    ['Up to 1M', 'business', 'Fits your visitors', 'Business fits up to about 1 million visitors a month.'],
    ['Over 1M', 'business_max', 'Fits your visitors', 'Business fits up to about 6 million visitors a month.'],
    ['Not sure', 'free', 'Start here', 'Start on Free. We count your real views and email you if you need more.'],
  ])('points "%s" at the %s plan', async (label, plan, why, answer) => {
    await tap(label)
    expect(onPlan).toHaveBeenLastCalledWith(plan, why)
    expect(says()).toBe(answer)
  })
})
