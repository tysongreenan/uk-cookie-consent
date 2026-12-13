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
 * Loads the real visitor widget (the same static bundle customers get) after
 * hydration, so React never sees its host node. Next.js navigation never
 * reloads the page, so on leaving we reset and hide it: the demo must not
 * restyle /pricing or /builder. Coming back shows it again. (Hidden, not
 * removed: the widget puts a removed host back, by design.)
 */
export function LiveA11yMenu({ runtime, src }: { runtime: A11yRuntimeConfig; src: string }) {
  useEffect(() => {
    const host = document.getElementById('cb-a11y-host')
    if (host) host.style.display = 'block'
    else if (!document.getElementById('cb-a11y-script')) {
      window.__cbA11yConfig = runtime
      const s = document.createElement('script')
      s.id = 'cb-a11y-script'
      s.src = src
      s.async = true
      document.head.appendChild(s)
    }
    return () => {
      try {
        window.cbAccessibility?.close()
        window.cbAccessibility?.reset()
        const h = document.getElementById('cb-a11y-host')
        if (h) h.style.display = 'none'
      } catch {
        /* never block navigation */
      }
    }
  }, [runtime, src])
  return null
}

/** Opens the live menu. Disabled until the widget has booted. */
export function TryMenuButton({ label = 'Try it on this page' }: { label?: string }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (window.cbAccessibility) return setReady(true)
    const started = Date.now()
    const id = window.setInterval(() => {
      // Give up after 10s (bundle blocked or failed); the button stays disabled.
      if (Date.now() - started > 10000) window.clearInterval(id)
      else if (window.cbAccessibility) {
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
