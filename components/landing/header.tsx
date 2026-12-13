'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useState, type MouseEvent } from 'react'
import { Button } from '@/components/ui/button'
import { useSession } from 'next-auth/react'
import { usePathname, useRouter } from 'next/navigation'
import { Menu, X } from 'lucide-react'
import { buildSignupHref, handleSignupCtaClick } from '@/lib/signup-navigation'

const NAV = [
  { href: '/pricing', label: 'Pricing' },
  { href: '/integrations', label: 'Integrations' },
  { href: '/compliance', label: 'Compliance' },
  { href: '/features', label: 'Features' },
  { href: '/support', label: 'Support' },
  { href: '/status', label: 'Status' },
]

export function Header() {
  const { data: session } = useSession()
  const router = useRouter()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const pathname = usePathname() || '/'
  const authCallback =
    pathname.startsWith('/tools/') || pathname.startsWith('/integrations/ai')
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
    <header className="sticky top-0 z-40 w-full border-b border-rule bg-background">
      <div className="mx-auto flex h-16 max-w-[1312px] items-center justify-between gap-8 px-5 md:h-20 md:px-8">
        <Link href="/" className="flex shrink-0 items-center rounded-md">
          <Image
            src="/logos/logo.svg"
            alt="Cookie Banner Generator"
            width={120}
            height={32}
            priority
            className="h-7 w-auto sm:h-8 dark:hidden"
          />
          <Image
            src="/logos/logo-dark.svg"
            alt="Cookie Banner Generator"
            width={120}
            height={32}
            priority
            className="h-7 w-auto sm:h-8 hidden dark:block"
          />
        </Link>

        <div className="hidden md:flex md:flex-1 md:items-center md:justify-between md:gap-8">
          <nav aria-label="Main" className="flex items-center gap-7 text-[15px] font-medium">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? 'page' : undefined}
                className="rounded-md py-1 text-foreground underline-offset-[6px] decoration-registry decoration-1 hover:underline aria-[current=page]:underline"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            {session ? (
              <Button asChild>
                <Link href="/dashboard">Dashboard</Link>
              </Button>
            ) : (
              <>
                <Button variant="outline" asChild>
                  <Link href={`/auth/signin${authCallback}`}>Sign In</Link>
                </Button>
                <Button asChild>
                  <Link href={signupHref} onClick={onSignupClick}>Sign up for free</Link>
                </Button>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="flex h-10 w-10 items-center justify-center rounded-md border border-input bg-background md:hidden"
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-rule bg-background md:hidden">
          <nav aria-label="Main" className="mx-auto max-w-[1312px] px-5 pb-6">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between border-b border-rule py-4 text-lg font-medium"
              >
                {item.label}
                <span aria-hidden="true" className="font-mono text-sm text-registry">+</span>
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
