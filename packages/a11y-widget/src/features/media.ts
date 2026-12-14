/** Stop media, CSS/WAAPI motion, and a few known animation runtimes.
 *  Finite animations finish (end state, content visible); loops pause.
 *  Do not set animation-duration: 0s on `body *` — that completes every
 *  animation at once (animationend storms) and tanks GSAP/Lottie/Framer sites.
 */
import { HOST_ID } from '../dom'

/** Animations inside our own shadow root (panel slide, switches) must keep running. */
function ours(a: Animation): boolean {
  const target = (a.effect as KeyframeEffect | null)?.target
  const root = target?.getRootNode()
  return Boolean(root && (root as ShadowRoot).host && (root as ShadowRoot).host.id === HOST_ID)
}

const mutedByUs = new WeakSet<HTMLMediaElement>()
const pausedByUs = new WeakSet<HTMLMediaElement>()
let muteObserver: MutationObserver | null = null
let stopObserver: MutationObserver | null = null
let gsapPausedByUs = false

function media(): HTMLMediaElement[] {
  return Array.from(document.querySelectorAll<HTMLMediaElement>('audio,video'))
}

function schedule(fn: () => void, slot: { id: number }): void {
  if (slot.id) return
  const raf =
    typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame
      : (cb: FrameRequestCallback) => setTimeout(cb, 16) as unknown as number
  slot.id = raf(() => {
    slot.id = 0
    fn()
  })
}

function cancelSlot(slot: { id: number }): void {
  if (!slot.id) return
  if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(slot.id)
  else clearTimeout(slot.id)
  slot.id = 0
}

const muteSlot = { id: 0 }
const stopSlot = { id: 0 }
const settleSlot = { id: 0 }

export function applyMuteSounds(on: boolean): void {
  if (on) {
    const muteAll = () =>
      media().forEach((m) => {
        if (!m.muted) {
          m.muted = true
          mutedByUs.add(m)
        }
      })
    muteAll()
    if (!muteObserver && typeof MutationObserver !== 'undefined') {
      muteObserver = new MutationObserver(() => schedule(muteAll, muteSlot))
      muteObserver.observe(document.documentElement, { childList: true, subtree: true })
    }
  } else {
    muteObserver?.disconnect()
    muteObserver = null
    media().forEach((m) => {
      if (mutedByUs.has(m)) {
        m.muted = false
        mutedByUs.delete(m)
      }
    })
  }
}

/** Web Animations we paused, so turning the toggle off resumes only those. */
const pausedAnims = new Set<Animation>()

function isLoop(a: Animation): boolean {
  try {
    const t = a.effect?.getComputedTiming()
    return !t || t.endTime === Infinity || t.iterations === Infinity
  } catch {
    return true
  }
}

/** Finishes per element in the last second, to spot sites that restart an
 *  animation from its end event (tickers, typewriters, sliders). */
const finishLog = new WeakMap<object, { n: number; since: number }>()
const RESTART_LIMIT = 3

/** Elements already counted in the current settle pass. One `transition: all`
 *  class swap starts several transitions on one element at once; that is one
 *  restart, not several. */
let countedThisPass: Set<object> | null = null

function restartedTooOften(target: object | null | undefined): boolean {
  if (!target) return false
  if (countedThisPass) {
    if (countedThisPass.has(target)) return (finishLog.get(target)?.n || 0) > RESTART_LIMIT
    countedThisPass.add(target)
  }
  const now = Date.now()
  const rec = finishLog.get(target)
  if (!rec || now - rec.since > 1000) {
    finishLog.set(target, { n: 1, since: now })
    return false
  }
  rec.n += 1
  return rec.n > RESTART_LIMIT
}

function pauseOurs(a: Animation): void {
  a.pause()
  pausedAnims.add(a)
}

/**
 * Finite motion (fade-ins, slide-ins, CSS transitions, Framer/Motion WAAPI
 * tweens) jumps to its end state, so content is visible and end events still
 * fire. Loops (spinners, marquees, carousels) are paused where they are.
 * Left alone: animations the page paused itself (scrubbed timelines) and
 * scroll/view-timeline animations, which track scroll rather than time.
 */
function settle(a: Animation): void {
  if (a.playState !== 'running' || ours(a)) return
  try {
    if (a.timeline && typeof document !== 'undefined' && a.timeline !== document.timeline) return
  } catch {
    /* ignore */
  }
  try {
    const target = (a.effect as KeyframeEffect | null)?.target
    // Finishing fires animationend/transitionend. A site that restarts on that
    // event would loop every frame (a flash), so pause repeat offenders instead.
    if (isLoop(a) || restartedTooOften(target)) pauseOurs(a)
    else a.finish()
  } catch {
    try {
      pauseOurs(a)
    } catch {
      /* ignore */
    }
  }
}

function settleWebAnimations(): void {
  // Drop animations that ended or left the page, so the set can't grow all session.
  pausedAnims.forEach((a) => {
    const target = (a.effect as KeyframeEffect | null)?.target as Element | null | undefined
    if (a.playState === 'idle' || a.playState === 'finished' || (target && !target.isConnected)) pausedAnims.delete(a)
  })
  if (typeof document.hidden === 'boolean' && document.hidden) return
  countedThisPass = new Set()
  try {
    document.getAnimations?.().forEach(settle)
  } catch {
    /* older browsers */
  } finally {
    countedThisPass = null
  }
}

function pauseGsap(on: boolean): void {
  try {
    const gsap = (window as unknown as { gsap?: { globalTimeline?: { paused: (v?: boolean) => boolean } } })
      .gsap
    const tl = gsap?.globalTimeline
    if (!tl || typeof tl.paused !== 'function') return
    if (on && !tl.paused()) {
      tl.paused(true)
      gsapPausedByUs = true
    } else if (!on && gsapPausedByUs) {
      tl.paused(false)
      gsapPausedByUs = false
    }
  } catch {
    /* page has no GSAP, or a different shape */
  }
}

let lottieFrozenByUs = false

function freezeLottieWeb(on: boolean): void {
  try {
    const w = window as unknown as Record<string, { freeze?: () => void; unfreeze?: () => void } | undefined>
    const lottie = w.lottie || w.bodymovin
    if (!lottie || typeof lottie.freeze !== 'function') return
    if (on && !lottieFrozenByUs) {
      lottie.freeze()
      lottieFrozenByUs = true
    } else if (!on && lottieFrozenByUs) {
      lottie.unfreeze?.()
      lottieFrozenByUs = false
    }
  } catch {
    /* page has no lottie-web */
  }
}

function pauseLottie(): void {
  document.querySelectorAll('lottie-player, dotlottie-player').forEach((el) => {
    const player = el as HTMLElement & { pause?: () => void }
    try {
      player.pause?.()
    } catch {
      /* ignore */
    }
  })
}

function pauseNow(): void {
  media().forEach((m) => {
    if (!m.paused) {
      m.pause()
      pausedByUs.add(m)
    }
    m.removeAttribute('autoplay')
  })
  settleWebAnimations()
  pauseGsap(true)
  pauseLottie()
  freezeLottieWeb(true)
}

/** New CSS animations/transitions announce themselves; WAAPI (element.animate)
 *  does not, so a light poll catches those (Framer Motion, Motion One, GSAP's
 *  WAAPI mode). Each run is one getAnimations() call. */
const POLL_MS = 250
let pollTimer: ReturnType<typeof setInterval> | null = null
const onMotionEvent = () => schedule(settleWebAnimations, settleSlot)
const MOTION_EVENTS = ['animationstart', 'transitionrun', 'transitionstart']

export function applyStopAnimations(on: boolean): void {
  const html = document.documentElement
  const canSettle = typeof document.getAnimations === 'function'
  // No getAnimations() (very old browsers): fall back to a CSS play-state pause.
  html.classList.toggle('cb-a11y-stopAnimationsCss', on && !canSettle)
  if (on) {
    pauseNow()
    if (!stopObserver && typeof MutationObserver !== 'undefined') {
      stopObserver = new MutationObserver((records) => {
        if (records.some((r) => Array.from(r.addedNodes).some((n) => n.nodeType === 1))) schedule(pauseNow, stopSlot)
      })
      stopObserver.observe(document.documentElement, { childList: true, subtree: true })
    }
    if (canSettle && !pollTimer) {
      for (const type of MOTION_EVENTS) document.addEventListener(type, onMotionEvent, true)
      pollTimer = setInterval(settleWebAnimations, POLL_MS)
    }
  } else {
    stopObserver?.disconnect()
    stopObserver = null
    cancelSlot(stopSlot)
    cancelSlot(settleSlot)
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
      for (const type of MOTION_EVENTS) document.removeEventListener(type, onMotionEvent, true)
    }
    pauseGsap(false)
    freezeLottieWeb(false)
    pausedAnims.forEach((a) => {
      try {
        if (a.playState === 'paused') a.play()
      } catch {
        /* ignore */
      }
    })
    pausedAnims.clear()
    media().forEach((m) => {
      if (pausedByUs.has(m)) {
        m.play().catch(() => {})
        pausedByUs.delete(m)
      }
    })
  }
}
