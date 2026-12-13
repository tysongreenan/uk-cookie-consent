'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'

/** macOS-style code window with a working copy button. */
export function CodeWindow({
  code,
  title,
  className = 'mb-6',
}: {
  code: string
  title?: string
  className?: string
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  async function copy() {
    let ok = true
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      ok = false
    }
    setState(ok ? 'copied' : 'failed')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setState('idle'), 2000)
  }

  return (
    <figure
      className={`overflow-hidden rounded-lg border border-[#1d4650] bg-[#0f2a31] text-left shadow-md ${className}`}
    >
      <div className="flex h-9 items-center gap-2 border-b border-white/10 bg-[#143841] px-3">
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        {title ? <span className="ml-2 truncate font-mono text-xs text-white/60">{title}</span> : null}
        <span className="ml-auto flex items-center gap-2">
          <span
            role="status"
            className={`text-xs text-white/80 transition-opacity duration-150 ${state === 'idle' ? 'opacity-0' : 'opacity-100'}`}
          >
            {state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : ''}
          </span>
          <button
            type="button"
            onClick={copy}
            aria-label="Copy code"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-white/75 transition-[background-color,color,transform] duration-150 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8fd6e0] motion-safe:active:scale-[0.97]"
          >
            {state === 'copied' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          </button>
        </span>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-[#e6f4f6]">
        <code>{code}</code>
      </pre>
    </figure>
  )
}
