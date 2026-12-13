// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildAdjustCss } from '../src/adjust-css'
import { applyStopAnimations } from '../src/features/media'

describe('stop-animations CSS', () => {
  it('pauses playback instead of zeroing every animation on the page', () => {
    const css = buildAdjustCss('https://example.com/a11y')
    expect(css).toContain('html.cb-a11y-stopAnimations')
    // Only as a fallback class for browsers without getAnimations(): a blanket
    // pause freezes fade-ins on their first frame and hides content.
    expect(css).toContain('html.cb-a11y-stopAnimationsCss body')
    expect(css).not.toMatch(/html\.cb-a11y-stopAnimations body[^{]*\{animation-play-state/)
    expect(css).not.toContain('animation-duration:0s')
    expect(css).not.toContain('transition-duration:0s')
  })
})

describe('applyStopAnimations', () => {
  afterEach(() => {
    applyStopAnimations(false)
    vi.unstubAllGlobals()
  })

  const anim = (playState: string, iterations: number) => ({
    playState,
    pause: vi.fn(),
    play: vi.fn(),
    finish: vi.fn(),
    effect: { target: document.body, getComputedTiming: () => ({ iterations, endTime: iterations === Infinity ? Infinity : 1000 }) },
  })

  it('finishes one-shot animations (content ends visible) and pauses loops', () => {
    const fadeIn = anim('running', 1)
    const spinner = anim('running', Infinity)
    document.getAnimations = () => [fadeIn, spinner] as unknown as Animation[]

    applyStopAnimations(true)
    expect(fadeIn.finish).toHaveBeenCalledTimes(1)
    expect(fadeIn.pause).not.toHaveBeenCalled()
    expect(spinner.pause).toHaveBeenCalledTimes(1)

    spinner.playState = 'paused'
    applyStopAnimations(false)
    expect(spinner.play).toHaveBeenCalledTimes(1)
  })

  it('catches animations that start after the toggle is on', () => {
    vi.useFakeTimers()
    const later = anim('running', 1)
    document.getAnimations = () => []
    applyStopAnimations(true)
    document.getAnimations = () => [later] as unknown as Animation[]
    vi.advanceTimersByTime(300)
    expect(later.finish).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })

  it('finishes every transition one class swap starts on an element (transition: all)', () => {
    const target = document.createElement('div')
    const props = [1, 2, 3, 4, 5].map(() => ({ ...anim('running', 1), effect: { target, getComputedTiming: () => ({ iterations: 1, endTime: 300 }) } }))
    document.getAnimations = () => props as unknown as Animation[]
    applyStopAnimations(true)
    for (const a of props) {
      expect(a.finish).toHaveBeenCalledTimes(1)
      expect(a.pause).not.toHaveBeenCalled()
    }
  })

  it('leaves scroll-linked animations alone', () => {
    const scrollBar = { ...anim('running', 1), timeline: {} }
    document.getAnimations = () => [scrollBar] as unknown as Animation[]
    applyStopAnimations(true)
    expect(scrollBar.finish).not.toHaveBeenCalled()
    expect(scrollBar.pause).not.toHaveBeenCalled()
  })

  it('pauses an animation the site keeps restarting from its end event, instead of flashing', () => {
    vi.useFakeTimers()
    const target = document.createElement('div')
    const ticker = () => ({ ...anim('running', 1), effect: { target, getComputedTiming: () => ({ iterations: 1, endTime: 500 }) } })
    let current = ticker()
    document.getAnimations = () => [current] as unknown as Animation[]
    applyStopAnimations(true)
    for (let i = 0; i < 4; i++) {
      current = ticker()
      vi.advanceTimersByTime(260)
    }
    expect(current.pause).toHaveBeenCalled()
    expect(current.finish).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('does not resume animations the page paused itself', () => {
    const pagePaused = anim('paused', Infinity)
    document.getAnimations = () => [pagePaused] as unknown as Animation[]
    applyStopAnimations(true)
    applyStopAnimations(false)
    expect(pagePaused.play).not.toHaveBeenCalled()
  })

  it('pauses running Web Animations once, not on every DOM mutation synchronously', () => {
    const pause = vi.fn()
    const play = vi.fn()
    const running = { playState: 'running', pause, play, effect: { target: document.body, getComputedTiming: () => ({ iterations: Infinity, endTime: Infinity }) } }
    const alreadyPaused = { playState: 'paused', pause, play, effect: { target: document.body } }
    document.getAnimations = () => [running as unknown as Animation, alreadyPaused as unknown as Animation]

    applyStopAnimations(true)
    expect(pause).toHaveBeenCalledTimes(1)

    document.body.appendChild(document.createElement('div'))
    document.body.appendChild(document.createElement('span'))
    expect(pause).toHaveBeenCalledTimes(1)
  })
})
