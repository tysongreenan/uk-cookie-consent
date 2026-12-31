'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Billing, BillingStep } from '@/lib/billing'

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; billing: Billing }
const FAILED = "That didn't work. Please try again, or email support@cookie-banner.ca."
const GIVE_UP_MS = 25_000

async function ask(step: BillingStep): Promise<{ url?: string; error?: string }> {
  try {
    const response = await fetch('/api/account/billing', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step }), signal: AbortSignal.timeout(GIVE_UP_MS),
    })
    const body = await response.json().catch(() => ({}))
    if (response.status === 401) return { error: 'You were signed out. Reload this page and sign in again.' }
    return response.ok ? body : { error: body.error || FAILED }
  } catch {
    return { error: FAILED }
  }
}

/** What Stripe knows about the account. `on` is false for people who don't hold the plan: then nothing is asked. */
export function useBilling(on: boolean) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [busy, setBusy] = useState<BillingStep | null>(null)
  const [error, setError] = useState('')
  const locked = useRef(false)

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/account/billing')
      if (!response.ok) throw new Error(`billing ${response.status}`)
      const billing: Billing = await response.json()
      setState({ status: 'ready', billing })
    } catch {
      // What was shown stays: only a first load that fails has nothing.
      setState((old) => (old.status === 'ready' ? old : { status: 'error' }))
    }
  }, [])
  const retry = useCallback(() => {
    setState({ status: 'loading' })
    void refresh()
  }, [refresh])

  useEffect(() => {
    if (on) void refresh()
  }, [on, refresh])
  useEffect(() => {
    // Back from Stripe, the browser can show this page exactly as it was: still "opening".
    const shown = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      locked.current = false
      setBusy(null)
      void refresh()
    }
    window.addEventListener('pageshow', shown)
    return () => window.removeEventListener('pageshow', shown)
  }, [refresh])

  /** Goes to Stripe's page for a step, or does it. 'done': and what is shown is up to date. */
  const take = useCallback(async (step: BillingStep): Promise<'done' | 'failed' | 'leaving'> => {
    if (locked.current) return 'failed'
    locked.current = true
    setBusy(step)
    setError('')
    const answer = await ask(step)
    if (answer.url) {
      window.location.href = answer.url
      return 'leaving'
    }
    if (answer.error) setError(answer.error)
    else await refresh()
    locked.current = false
    setBusy(null)
    return answer.error ? 'failed' : 'done'
  }, [refresh])

  return { ...state, retry, refresh, take, busy, error }
}
