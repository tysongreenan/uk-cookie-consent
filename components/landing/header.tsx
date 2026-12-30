'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useState, type MouseEvent } from 'react'
import { Button } from '@/components/ui/button'
import { useSession } from 'next-auth/react'
import { usePathname, useRouter } from 'next/navigation'
import { Menu, X } from 'lucide-react'
import { newPricingOn } from '@/lib/plan-settings'
import { buildSignupHref, handleSignupCtaClick } from '@/lib/signup-navigation'

const NAV = [
  { href: '/pricing', label: 'Pricing' },
  { href: '/integrations', label: 'Integrations' },
  { href: '/compliance', label: 'Compliance' },
  { href: '/features', label: 'Features' },
  { href: '/support', label: 'Support' },
  { href: '/status', label: 'Status' },
]

/** Six links and two buttons don't fit a tablet, so there the menu button takes over. Waits for the new pricing, like everything else that changes with it. */
const AT = newPricingOn()
  ? { bar: 'hidden lg:flex lg:flex-1 lg:items-center lg:justify-between lg:gap-6', menu: 'lg:hidden' }
  : { bar: 'hidden md:flex md:flex-1 md:items-center md:justify-between md:gap-6', menu: 'md:hidden' }

/** `sticky={false}` where the page's own content needs the whole screen, like the plan cards. */
export function Header({ sticky = true }: { sticky?: boolean } = {}) {
  const { data: session } = useSession()
  const router = useRouter()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const pathname = usePathname() || '/'
  const authCallback = pathname.startsWith('/tools/')
    ? `?callbackUrl=${encodeURIComponent(pathname)}`
    : ''
  const signupHref = buildSignupHref(pathname)

  const onSignupClick = (event: MouseEvent<HTMLAnchorElement>) => {
    setMobileMenuOpen(false)
    handleSignupCtaClick(event, signupHref, {
      navigate: (href) => router.push(href),
    })
  }

  return (
    <header className={`${sticky ? 'sticky' : 'relative'} top-0 z-40 w-full px-3 pt-3`}>
      <div className="mx-auto flex h-14 max-w-[1040px] items-center justify-between gap-6 rounded-2xl border border-black/5 bg-background/95 pl-4 pr-2 dark:border-white/10 shadow-[0_8px_30px_-12px_rgba(15,23,60,0.35)] supports-[backdrop-filter]:bg-background/90 supports-[backdrop-filter]:backdrop-blur-md md:rounded-full md:pl-5">
        <Link href="/" className="flex shrink-0 items-center rounded-md">
          <Image
            src="/logos/logo.svg"
            alt="Cookie Banner Generator"
            width={120}
            height={32}
            priority
            className="h-6 w-auto sm:h-7 dark:hidden"
          />
          <Image
            src="/logos/logo-dark.svg"
            alt="Cookie Banner Generator"
            width={120}
            height={32}
            priority
            className="h-6 w-auto sm:h-7 hidden dark:block"
          />
        </Link>

        <div className={AT.bar}>
          <nav aria-label="Main" className="flex items-center gap-1 text-sm font-medium">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? 'page' : undefined}
                className="rounded-full px-3 py-1.5 text-foreground/75 transition-colors hover:bg-muted hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:text-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {session ? (
              <Button asChild size="sm" className="rounded-full">
                <Link href="/dashboard">Dashboard</Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" asChild className="rounded-full">
                  <Link href={`/auth/signin${authCallback}`}>Sign In</Link>
                </Button>
                <Button asChild size="sm" className="rounded-full">
                  <Link href={signupHref} onClick={onSignupClick}>Sign up for free</Link>
                </Button>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className={`flex h-10 w-10 items-center justify-center rounded-xl ${AT.menu}`}
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className={`mx-auto mt-2 max-w-[1040px] rounded-2xl border border-black/5 bg-background shadow dark:border-white/10-[0_8px_30px_-12px_rgba(15,23,60,0.35)] ${AT.menu}`}>
          <nav aria-label="Main" className="px-5 pb-5">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between border-b border-border py-3.5 text-base font-medium"
              >
                {item.label}
                <span aria-hidden="true" className="text-muted-foreground">→</span>
              </Link>
            ))}

            <div className="flex flex-col gap-3 pt-6">
              {session ? (
                <Button asChild size="lg" className="w-full">
                  <Link href="/dashboard">Dashboard</Link>
                </Button>
              ) : (
                <>
                  <Button asChild size="lg" className="w-full">
                    <Link href={signupHref} onClick={onSignupClick}>Sign up for free</Link>
                  </Button>
                  <Button asChild size="lg" variant="outline" className="w-full">
                    <Link href={`/auth/signin${authCallback}`}>Sign In</Link>
                  </Button>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
