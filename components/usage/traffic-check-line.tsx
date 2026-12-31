'use client'

import { formatViews } from '@/lib/plan-settings'
import { useUsage } from './use-usage'

/** How the free 7-day traffic check is going, behind the number of banners. Nothing when none is running. */
export function TrafficCheckLine() {
  const state = useUsage()
  const check = state.status === 'ready' ? state.answer.trafficCheck : undefined
  if (!check) return null
  return (
    <>
      {' · '}
      <span className="tabular-nums">
        {check.day
          ? `Traffic check, day ${check.day} of 7: ${formatViews(check.views)} ${check.views === 1 ? 'view' : 'views'} so far`
          : 'Your 7-day traffic check starts tomorrow'}
      </span>
    </>
  )
}
