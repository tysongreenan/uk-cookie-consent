'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { captureEvent } from '@/lib/analytics'
import type { Purchase } from '@/lib/plan-checkout'

export type { Purchase }

const sameThing = (a: Purchase | null, b: Purchase) => a !== null && JSON.stringify(a) === JSON.stringify(b)
const FAILED = "We couldn't open the payment page. Nothing was charged. Please try again."
const GIVE_UP_MS = 25_000

/** Opens Stripe for one purchase. `busy(p)` is true for the button that was pressed. */
export function useCheckout() {
  const [opening, setOpening] = useState<Purchase | null>(null)
  const [error, setError] = useState('')
  // Closed or left while Stripe was still answering: stay where they are now.
  const here = useRef(true)
  // Two quick presses both see the old state, so the lock is a ref.
  const locked = useRef(false)
  useEffect(() => {
    here.current = true
    // Back from Stripe, the browser can show this page exactly as it was: still "opening".
    const shown = (event: PageTransitionEvent) => { 
      if (!event.persisted) return
      locked.current = false
      setOpening(null)
    }
    window.addEventListener('pageshow', shown)
    return () => {
      here.current = false
      window.removeEventListener('pageshow', shown)
    }
  }, [])

  /** `leaving` runs right before the browser goes to Stripe. */
  async function buy(purchase: Purchase, leaving?: () => void) {
    if (locked.current) return
    locked.current = true
    setOpening(purchase)
    setError('')
    const what = 'plan' in purchase ? { plan: purchase.plan, period: purchase.period ?? 'year' } : { topups: purchase.topups }
    captureEvent('checkout_started', what)
    const stop = new AbortController()
    const timer = setTimeout(() => stop.abort(), GIVE_UP_MS)
    let problem = FAILED
    try {
      const response = await fetch('/api/upgrade/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(purchase),
        signal: stop.signal,
      })
      const body = await response.json().catch(() => ({}))
      if (!here.current) return
      if (response.ok && body.url) {
        leaving?.()
        window.location.href = body.url
        return
      }
      problem = response.status === 401 ? 'You were signed out. Reload this page and sign in again.' : body.error || FAILED
    } catch {
      if (!here.current) return
    } finally {
      clearTimeout(timer)
    }
    setError(problem)
    captureEvent('checkout_failed', what)
    locked.current = false
    setOpening(null)
  }

  const clear = useCallback(() => setError(''), [])
  return { buy, error, clear, busy: (purchase: Purchase) => sameThing(opening, purchase), opening: opening !== null }
}
