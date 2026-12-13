/**
 * Per-element font scaling. Sites mix px/rem/em, so scaling <html> alone misses
 * most text; instead we record each text-bearing element's original computed
 * size once and set an !important inline size from it. Idempotent for any scale,
 * fully reversible, and watches for new nodes while active.
 */
import { HOST_ID } from '../dom'

const ORIG_ATTR = 'data-cb-a11y-fs'
/** The author's own inline font-size (page builders set these); restored on reset. */
const INLINE_ATTR = 'data-cb-a11y-fs-inline'
const MAX_ELEMENTS = 6000
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'PATH', 'IFRAME', 'CANVAS', 'VIDEO', 'AUDIO'])

let currentScale = 1
let observer: MutationObserver | null = null

function hasOwnText(el: Element): boolean {
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === 3 && (node.textContent || '').trim()) return true
  }
  return false
}

function isTarget(el: Element): el is HTMLElement {
  if (SKIP.has(el.tagName.toUpperCase()) || el.id === HOST_ID || el.closest(`#${HOST_ID}`)) return false
  return hasOwnText(el) || el.matches('input,textarea,select,button')
}

function setAuthorSize(el: HTMLElement): void {
  const inline = el.getAttribute(INLINE_ATTR)
  if (inline) {
    const important = inline.endsWith('!')
    el.style.setProperty('font-size', important ? inline.slice(0, -1) : inline, important ? 'important' : '')
  } else {
    el.style.removeProperty('font-size')
  }
}

function scaledPx(el: HTMLElement, scale: number): string {
  return `${Math.round(nextSize(parseFloat(el.getAttribute(ORIG_ATTR) || ''), scale) * 100) / 100}px`
}

/**
 * Record each element's unscaled size, then write the scaled sizes.
 * Reading and writing in two passes matters: a <strong> inside an already
 * enlarged <p> inherits the enlarged size, and recording that as "original"
 * scaled it twice (150% made bold words 36px next to 24px text). Elements
 * added later can sit inside enlarged ancestors too, so those ancestors are
 * briefly put back to their author size while the new nodes are measured.
 */
function scaleAll(els: HTMLElement[], scale: number): void {
  const fresh = els.filter((el) => !el.hasAttribute(ORIG_ATTR))
  if (fresh.length) {
    const lifted = new Set<HTMLElement>()
    for (const el of fresh) {
      for (let a = el.parentElement; a; a = a.parentElement) {
        if (lifted.has(a)) break
        if (a.hasAttribute(ORIG_ATTR)) lifted.add(a)
      }
    }
    // A font-size transition on an ancestor would start on the lift and leave
    // the child reading the scaled start value, so hold transitions off.
    const transitions = new Map<HTMLElement, [string, string]>()
    lifted.forEach((a) => {
      transitions.set(a, [a.style.getPropertyValue('transition'), a.style.getPropertyPriority('transition')])
      a.style.setProperty('transition', 'none', 'important')
      setAuthorSize(a)
    })
    for (const el of fresh) {
      const orig = parseFloat(getComputedStyle(el).fontSize)
      if (!Number.isFinite(orig) || orig <= 0) continue
      el.setAttribute(ORIG_ATTR, String(orig))
      const inline = el.style.getPropertyValue('font-size')
      if (inline) el.setAttribute(INLINE_ATTR, `${inline}${el.style.getPropertyPriority('font-size') === 'important' ? '!' : ''}`)
    }
    lifted.forEach((a) => a.style.setProperty('font-size', scaledPx(a, scale), 'important'))
    // One style flush for all of them, so transitions come back without
    // animating from the author size (and without a layout per ancestor).
    if (lifted.size) void getComputedStyle(lifted.values().next().value as HTMLElement).fontSize
    lifted.forEach((a) => {
      const [value, priority] = transitions.get(a) || ['', '']
      if (value) a.style.setProperty('transition', value, priority)
      else a.style.removeProperty('transition')
    })
  }
  for (const el of els) {
    if (el.hasAttribute(ORIG_ATTR)) el.style.setProperty('font-size', scaledPx(el, scale), 'important')
  }
}

function nextSize(orig: number, scale: number): number {
  const scaled = orig * scale
  // Enlarged tiny type (10–12px captions, legal, nav) still fails low vision if we
  // only multiply. Mild enlarge: 15px floor. Visually-impaired-scale (≥140%): 18px.
  if (scale >= 1.4) return Math.max(scaled, 18)
  if (scale > 1) return Math.max(scaled, 15)
  return scaled
}

function collect(root: Element, out: HTMLElement[]): void {
  if (out.length >= MAX_ELEMENTS) return
  if (isTarget(root)) out.push(root)
  const all = root.querySelectorAll('*')
  for (let i = 0; i < all.length && out.length < MAX_ELEMENTS; i++) if (isTarget(all[i])) out.push(all[i] as HTMLElement)
}

function walk(scale: number): void {
  const out: HTMLElement[] = []
  if (document.body) collect(document.body, out)
  // collect() includes <body> itself only if it has its own text; that's fine.
  scaleAll(out, scale)
}

function restore(): void {
  document.querySelectorAll(`[${ORIG_ATTR}]`).forEach((el) => {
    setAuthorSize(el as HTMLElement)
    el.removeAttribute(ORIG_ATTR)
    el.removeAttribute(INLINE_ATTR)
  })
}

export function applyFontSize(percent: number): void {
  const scale = percent / 100
  if (scale === 1) {
    currentScale = 1
    restore()
    stopObserving()
    return
  }
  currentScale = scale
  walk(scale)
  startObserving()
}

/**
 * New content (client-side page changes, lazy sections) is scaled inside the
 * MutationObserver callback, which runs before the browser paints, so it never
 * shows at the old size first. Only the added subtrees are measured. Observes
 * <html>, not <body>, so frameworks that swap <body> on navigation stay covered.
 */
function onMutations(records: MutationRecord[]): void {
  if (currentScale === 1) return
  const out: HTMLElement[] = []
  const seen = new Set<Element>()
  for (const r of records) {
    if (r.type !== 'childList') continue
    // Text added to an existing element can make it a target.
    if (r.target instanceof Element && !seen.has(r.target) && r.target !== document.documentElement) {
      seen.add(r.target)
      if (!r.target.hasAttribute(ORIG_ATTR) && r.target.closest('body') && isTarget(r.target)) out.push(r.target)
    }
    r.addedNodes.forEach((n) => {
      if (n instanceof Element && !seen.has(n) && n.closest('body')) {
        seen.add(n)
        collect(n, out)
      }
    })
    if (out.length >= MAX_ELEMENTS) break
  }
  if (out.length) scaleAll(out, currentScale)
}

function startObserving(): void {
  if (observer || typeof MutationObserver === 'undefined') return
  observer = new MutationObserver((records) => {
    try {
      onMutations(records)
    } catch {
      /* never break the host page */
    }
  })
  observer.observe(document.documentElement, { childList: true, subtree: true })
}

function stopObserving(): void {
  observer?.disconnect()
  observer = null
}
