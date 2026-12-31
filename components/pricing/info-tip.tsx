'use client'

import { useRef, useState, type ReactNode } from 'react'
import { Popover } from 'radix-ui'
import { Info } from 'lucide-react'

/**
 * A small "i" button with a short explanation. Opens on hover, tap, Enter or Space;
 * Escape or a tap elsewhere closes it. It shifts to stay on screen. `asText` shows the label instead of the "i".
 */
export function InfoTip({ label, asText = false, children }: { label: string; asText?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const byMouse = useRef(false)
  const timer = useRef(0)

  function hover(next: boolean) {
    window.clearTimeout(timer.current)
    // A short delay, so the pointer can travel from the icon to the text.
    timer.current = window.setTimeout(() => {
      byMouse.current = next
      setOpen(next)
    }, next ? 80 : 150)
  }
  const onHover = {
    onPointerEnter: (e: React.PointerEvent) => e.pointerType === 'mouse' && hover(true),
    onPointerLeave: (e: React.PointerEvent) => e.pointerType === 'mouse' && byMouse.current && hover(false),
  }

  return (
    <Popover.Root open={open} onOpenChange={(next) => { window.clearTimeout(timer.current); byMouse.current = false; setOpen(next) }}>
      <Popover.Trigger
        aria-label={asText ? undefined : label}
        {...onHover}
        // Already open from hovering: a click keeps it open instead of closing it.
        onClick={(e) => { if (open && byMouse.current) { e.preventDefault(); byMouse.current = false } }}
        className={asText
          ? 'relative whitespace-nowrap text-primary underline underline-offset-4 after:absolute after:-inset-x-1 after:-inset-y-1.5'
          : 'relative -my-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full align-middle text-muted-foreground after:absolute after:-inset-2.5 hover:text-foreground data-[state=open]:text-foreground'}
      >
        {asText ? label : <Info className="h-4 w-4" aria-hidden="true" />}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          sideOffset={6}
          collisionPadding={16}
          aria-label={label}
          {...onHover}
          // From the keyboard or a tap, focus moves in so a screen reader reads it. Hovering leaves focus alone.
          onOpenAutoFocus={(e) => byMouse.current && e.preventDefault()}
          onCloseAutoFocus={(e) => byMouse.current && e.preventDefault()}
          className="z-50 max-w-[min(18rem,calc(100vw-2rem))] text-pretty rounded-lg border border-border bg-popover p-3 text-sm text-popover-foreground shadow-lg outline-none"
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
