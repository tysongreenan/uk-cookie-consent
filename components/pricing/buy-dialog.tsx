'use client'

import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { useUsage } from '@/components/usage/use-usage'
import type { BillingPeriod, MeteredPlan } from '@/lib/plan-settings'
import { BuyFlow } from './buy-flow'

export interface OpenBuy { plan: MeteredPlan; period: BillingPeriod | null; back: boolean }

/** The browser's own dialog: it keeps focus inside and the page behind it out of reach, and closes on Escape or a phone's Back. */
export function BuyDialog({ plan, period, back, onPeriod, onClose }: OpenBuy & { onPeriod: (period: BillingPeriod) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const usage = useUsage()

  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal() }, [])

  // On a phone the keyboard lies over the bottom of the page. Stay above it, in the height that is left.
  useEffect(() => {
    const screen = window.visualViewport
    const box = dialog.current
    if (!screen || !box) return
    const fit = () => {
      if (screen.scale > 1.01) return
      box.style.setProperty('--room', `${screen.height}px`)
      box.style.setProperty('--keyboard', `${Math.max(0, window.innerHeight - screen.height - screen.offsetTop)}px`)
    }
    fit()
    screen.addEventListener('resize', fit)
    screen.addEventListener('scroll', fit)
    return () => {
      screen.removeEventListener('resize', fit)
      screen.removeEventListener('scroll', fit)
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby="buy-title"
      onClose={onClose}
      // A press outside closes it, but never once there is a form to lose.
      onPointerDown={(event) => {
        const r = event.currentTarget.getBoundingClientRect()
        const outside = event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom
        if (outside && event.target === event.currentTarget && !event.currentTarget.querySelector('form')) event.currentTarget.close()
      }}
      className="m-0 mt-auto max-h-[calc(var(--room,100dvh)-0.5rem)] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-2xl border border-border bg-card p-0 text-foreground shadow-xl backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-black/50 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-4 motion-safe:duration-200 max-sm:bottom-[var(--keyboard,0px)] sm:m-auto sm:w-[29rem] sm:rounded-2xl"
    >
      <div className="relative p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-7">
        <BuyFlow plan={plan} period={period} back={back} onPeriod={onPeriod} inPopup usage={usage} titleId="buy-title" />
        {/* Last in the page, so the first stop for the keyboard is the choice; it sits in the top corner. */}
        <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="absolute right-2.5 top-2.5 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground sm:right-4 sm:top-4">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </dialog>
  )
}
