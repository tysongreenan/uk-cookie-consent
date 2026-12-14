'use client'

import { A11yMenuPreview } from '@/components/banner/a11y-menu-preview'
import { A11Y_DEMO_BANNER } from '@/lib/accessibility/demo-config'

/**
 * The visitor menu inside a browser frame, with a stand-in page behind it.
 * Uses the same React preview the banner builder shows owners, so the look
 * matches what ships. Interactive: close it, reopen it from the round button.
 */
export function A11yShowcase({ className = '' }: { className?: string }) {
  return (
    <figure className={`theme-light overflow-hidden rounded-2xl border border-border bg-card shadow-[0_24px_60px_-30px_rgba(15,23,60,0.35)] ${className}`}>
      <div className="flex items-center gap-1.5 border-b border-border bg-muted/50 px-4 py-2.5" aria-hidden="true">
        <span className="h-2.5 w-2.5 rounded-full bg-border" />
        <span className="h-2.5 w-2.5 rounded-full bg-border" />
        <span className="h-2.5 w-2.5 rounded-full bg-border" />
        <span className="ml-3 h-5 flex-1 rounded-md bg-background" />
      </div>
      <div className="relative h-[540px] overflow-hidden bg-white sm:h-[580px]">
        <div className="space-y-4 p-6 sm:p-8" aria-hidden="true">
          <div className="flex items-center justify-between">
            <span className="h-4 w-24 rounded bg-slate-300" />
            <span className="flex gap-3">
              <span className="h-3 w-12 rounded bg-slate-200" />
              <span className="h-3 w-12 rounded bg-slate-200" />
              <span className="h-3 w-12 rounded bg-slate-200" />
            </span>
          </div>
          <div className="pt-6">
            <span className="block h-7 w-3/4 rounded bg-slate-300" />
            <span className="mt-3 block h-7 w-1/2 rounded bg-slate-300" />
          </div>
          <span className="block h-3 w-full rounded bg-slate-200" />
          <span className="block h-3 w-11/12 rounded bg-slate-200" />
          <span className="block h-3 w-4/5 rounded bg-slate-200" />
          <div className="grid grid-cols-3 gap-3 pt-4">
            <span className="h-24 rounded-lg bg-slate-100" />
            <span className="h-24 rounded-lg bg-slate-100" />
            <span className="h-24 rounded-lg bg-slate-100" />
          </div>
        </div>
        <A11yMenuPreview config={A11Y_DEMO_BANNER} customization shipping embedded />
      </div>
      <figcaption className="sr-only">Preview of the Accessibility Menu panel open on a website.</figcaption>
    </figure>
  )
}
