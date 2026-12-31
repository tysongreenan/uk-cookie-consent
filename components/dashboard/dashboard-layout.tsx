'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { X } from 'lucide-react'
import { Sidebar } from './sidebar'
import { WorkspaceMenuContainerContext } from './workspace-switcher'
import { DashboardHeader } from './header'
import { FirstSignInNotice } from './first-sign-in-notice'
import { DashboardUsageNotice } from '@/components/usage/usage-notice'
import { cn } from '@/lib/utils'

interface DashboardLayoutProps {
  children: React.ReactNode
  className?: string
}

export function DashboardLayout({ children, className }: DashboardLayoutProps) {
  const drawerRef = useRef<HTMLDialogElement | null>(null)
  const pathname = usePathname()

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerEl, setDrawerEl] = useState<HTMLDialogElement | null>(null)

  const setDrawerNode = useCallback((el: HTMLDialogElement | null) => {
    drawerRef.current = el
    setDrawerEl(el)
  }, [])

  const openMenu = useCallback(() => {
    setDrawerOpen(true)
    drawerRef.current?.showModal()
  }, [])
  const closeMenu = useCallback(() => drawerRef.current?.close(), [])

  // If the viewport widens past the drawer breakpoint while it is open, close it:
  // CSS hides the dialog but a modal dialog would keep the page inert.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) drawerRef.current?.close()
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Close the phone menu after navigating.
  useEffect(() => {
    closeMenu()
  }, [pathname, closeMenu])

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <div className="sticky top-0 hidden h-screen w-64 shrink-0 bg-background lg:block">
        <Sidebar />
      </div>

      {/* Phone and tablet menu: a modal dialog, so the page behind is inert and Escape closes it */}
      <dialog
        ref={setDrawerNode}
        onClose={() => setDrawerOpen(false)}
        aria-label="Dashboard menu"
        className="dash-drawer m-0 h-[100svh] max-h-none w-[min(18rem,85vw)] max-w-none bg-transparent p-0 backdrop:bg-black/40 lg:hidden"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeMenu()
        }}
      >
        <div className="relative h-full bg-background shadow-xl">
          {drawerOpen && (
            <WorkspaceMenuContainerContext.Provider value={drawerEl}>
              <Sidebar />
            </WorkspaceMenuContainerContext.Provider>
          )}
          <button
            type="button"
            autoFocus
            onClick={closeMenu}
            aria-label="Close menu"
            className="absolute right-3 top-4 inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader onOpenMenu={openMenu} />
        <main className={cn('flex-1', className)}>
          <FirstSignInNotice />
          <DashboardUsageNotice />
          {children}
        </main>
      </div>

      <style>{`
        .dash-drawer[open] { animation: dash-drawer-in 220ms cubic-bezier(0.2, 0.8, 0.2, 1); }
        @keyframes dash-drawer-in { from { transform: translateX(-100%); } to { transform: none; } }
        @media (prefers-reduced-motion: reduce) { .dash-drawer[open] { animation: none; } }
      `}</style>
    </div>
  )
}
