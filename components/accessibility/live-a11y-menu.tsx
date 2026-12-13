'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { A11yRuntimeConfig } from '@/lib/accessibility/config'

declare global {
  interface Window {
    __cbA11yConfig?: A11yRuntimeConfig
    cbAccessibility?: { open: () => void; close: () => void; toggle: () => void; reset: () => void; version: number }
  }
}

/**
 * Loads the real visitor widget (the same static bundle customers get) on this
 * page only, after hydration so React never sees its host node. The widget
 * guards against booting twice.
 */
export function LiveA11yMenu({ runtime, src }: { runtime: A11yRuntimeConfig; src: string }) {
  useEffect(() => {
    if (window.cbAccessibility || document.getElementById('cb-a11y-script')) return
    window.__cbA11yConfig = runtime
    const s = document.createElement('script')
    s.id = 'cb-a11y-script'
    s.src = src
    s.async = true
    document.head.appendChild(s)
  }, [runtime, src])
  return null
}

/** Opens the live menu. Disabled until the widget has booted. */
export function TryMenuButton({ label = 'Try it on this page' }: { label?: string }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (window.cbAccessibility) return setReady(true)
    const id = window.setInterval(() => {
      if (window.cbAccessibility) {
        setReady(true)
        window.clearInterval(id)
      }
    }, 200)
    return () => window.clearInterval(id)
  }, [])
  return (
    <Button size="lg" variant="outline" disabled={!ready} onClick={() => window.cbAccessibility?.open()}>
      {label}
    </Button>
  )
}
