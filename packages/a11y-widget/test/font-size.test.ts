// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyFontSize } from '../src/features/font-size'

/**
 * jsdom has no cascade, so model the one rule that matters here: an element
 * without its own size inherits its parent's computed size. data-size is the
 * author's stylesheet size.
 */
function computedSize(el: Element | null): string {
  if (!el || !(el instanceof HTMLElement)) return '16px'
  if (el.style.fontSize) return el.style.fontSize
  if (el.dataset.size) return el.dataset.size
  return computedSize(el.parentElement)
}

beforeEach(() => {
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => ({ fontSize: computedSize(el) }) as CSSStyleDeclaration)
})

afterEach(() => {
  applyFontSize(100)
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

const size = (id: string) => getComputedStyle(document.getElementById(id)!).fontSize

describe('applyFontSize', () => {
  it('scales nested text once, not twice', () => {
    document.body.innerHTML = '<p id="p" data-size="16px">Some <strong id="s">bold</strong> text <a id="a" href="#">link</a></p>'
    applyFontSize(150)
    expect(size('p')).toBe('24px')
    expect(size('s')).toBe('24px')
    expect(size('a')).toBe('24px')
  })

  it('restores the author size on reset', () => {
    document.body.innerHTML = '<p id="p" data-size="16px">Text <strong id="s">bold</strong></p>'
    applyFontSize(150)
    applyFontSize(100)
    expect(size('p')).toBe('16px')
    expect(size('s')).toBe('16px')
  })

  it('scales content added later before the next paint, measured at its unscaled size', async () => {
    document.body.innerHTML = '<p id="p" data-size="16px">Intro</p>'
    applyFontSize(150)
    const p = document.getElementById('p')!
    const em = document.createElement('em')
    em.id = 'e'
    em.textContent = 'added'
    p.appendChild(em)
    const h1 = document.createElement('h1')
    h1.id = 'h'
    h1.dataset.size = '32px'
    h1.textContent = 'New page'
    document.body.appendChild(h1)
    // MutationObserver callbacks are microtasks: they run before rendering, no timer.
    await Promise.resolve()
    expect(size('h')).toBe('48px')
    expect(size('e')).toBe('24px')
    expect(size('p')).toBe('24px')
  })
})
