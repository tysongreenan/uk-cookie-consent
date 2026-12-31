'use client'

import { useCallback, useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { newPricingOn } from '@/lib/plan-settings'
import type { UsageSummary, UsageViewer } from '@/lib/plan-usage'
import type { TrafficProgress } from '@/lib/traffic-check'

export interface UsageAnswer {
  access: UsageViewer['access']
  ownerName: string | null
  usage?: UsageSummary
  /** Only while a free 7-day traffic check runs. */
  trafficCheck?: TrafficProgress
}
type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; answer: UsageAnswer }

// Several parts of one page ask at once, and people click between dashboard pages.
const KEEP_MS = 60_000
let kept: { key: string; at: number; answer: Promise<UsageAnswer> } | null = null

function load(key: string, fresh: boolean): Promise<UsageAnswer> {
  if (!fresh && kept?.key === key && Date.now() - kept.at < KEEP_MS) return kept.answer
  const answer = fetch('/api/account/usage').then((response) => {
    if (!response.ok) throw new Error(`usage ${response.status}`)
    return response.json() as Promise<UsageAnswer>
  })
  kept = { key, at: Date.now(), answer }
  answer.catch(() => (kept = null))
  return answer
}

/** The current workspace's usage. Never asks while the new pricing is off or nobody is signed in. */
export function useUsage(): State & { retry: () => void; refresh: () => Promise<void> } {
  const { data: session } = useSession()
  const key = session?.user?.id ? `${session.user.id}/${session.user.currentTeamId || ''}/${session.user.planTier}` : null
  const [state, setState] = useState<State>({ status: 'loading' })
  const [tries, setTries] = useState(0)

  useEffect(() => {
    if (!key || !newPricingOn()) return
    let current = true
    load(key, tries > 0).then(
      (answer) => current && setState({ status: 'ready', answer }),
      () => current && setState({ status: 'error' }),
    )
    return () => { current = false }
  }, [key, tries])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setTries((n) => n + 1)
  }, [])
  /** Asks again and keeps showing what there is meanwhile. */
  const refresh = useCallback(async () => {
    if (key) await load(key, true).then((answer) => setState({ status: 'ready', answer }), () => {})
  }, [key])
  return { ...state, retry, refresh }
}
