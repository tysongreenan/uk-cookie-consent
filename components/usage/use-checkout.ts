'use client'

import { useState } from 'react'
import { captureEvent } from '@/lib/analytics'
import type { MeteredPlan } from '@/lib/plan-settings'

/** What to pay for: a yearly plan (exact Business size included) or top-ups. */
export type Purchase = { plan: MeteredPlan } | { topups: number }

const sameThing = (a: Purchase | null, b: Purchase) => a !== null && JSON.stringify(a) === JSON.stringify(b)

/** Opens Stripe for one purchase. `busy(p)` is true for the button that was pressed. */
export function useCheckout() {
  const [opening, setOpening] = useState<Purchase | null>(null)
  const [error, setError] = useState('')

  async function buy(purchase: Purchase) {
    if (opening) return
    setOpening(purchase)
    setError('')
    captureEvent('checkout_started', 'plan' in purchase ? { plan: purchase.plan } : { topups: purchase.topups })
    try {
      const response = await fetch('/api/upgrade/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(purchase),
      })
      const body = await response.json().catch(() => ({}))
      if (response.ok && body.url) {
        window.location.href = body.url
        return
      }
      setError(body.error || "We couldn't open the payment page. Please try again.")
    } catch {
      setError("We couldn't open the payment page. Please try again.")
    }
    captureEvent('checkout_failed', 'plan' in purchase ? { plan: purchase.plan } : { topups: purchase.topups })
    setOpening(null)
  }

  return { buy, error, busy: (purchase: Purchase) => sameThing(opening, purchase), opening: opening !== null }
}
