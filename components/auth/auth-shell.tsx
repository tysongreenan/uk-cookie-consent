import Image from 'next/image'
import Link from 'next/link'
import { Check } from 'lucide-react'

const DEFAULT_POINTS = [
  'Free for one banner',
  'One script tag on WordPress, Shopify or any site',
  'PIPEDA, Law 25, GDPR and CCPA modes',
  '16 banner languages',
]

function Logo({ className = 'h-8' }: { className?: string }) {
  return (
    <Link
      href="/"
      className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logos/logo.svg" alt="Cookie Banner" className={`${className} dark:hidden`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logos/logo-dark.svg" alt="Cookie Banner" className={`${className} hidden dark:block`} />
    </Link>
  )
}

/** A real banner, as a visitor would see it. Pinned light so it reads the same in dark mode. */
function BannerCard() {
  return (
    <figure
      aria-hidden="true"
      className="theme-light w-[340px] rounded-2xl border border-black/5 bg-card p-5 shadow-[0_24px_60px_-20px_rgba(6,30,36,0.55),0_2px_6px_rgba(6,30,36,0.12)]"
    >
      <div className="flex items-center justify-between">
        <p className="text-[15px] font-semibold text-foreground">We use cookies</p>
        <span className="rounded-full border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
          Example
        </span>
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
        We use cookies to run this site and, with your OK, to measure visits. You can change this any time.
      </p>
      <div className="mt-4 grid grid-cols-3 gap-2 text-[12.5px] font-medium">
        <span className="rounded-full border border-border py-2 text-center text-foreground">Settings</span>
        <span className="rounded-full border border-border py-2 text-center text-foreground">Reject all</span>
        <span className="rounded-full bg-primary py-2 text-center text-primary-foreground">Accept all</span>
      </div>
    </figure>
  )
}

/*
 * Shared frame for sign in, sign up and password pages (Mobbin: Sprig, Unify).
 * The form sits on the page itself; desktop adds an inset photo panel with the
 * product floating on it. Phones get the logo and the form only.
 */
export function AuthShell({
  children,
  heading = 'A cookie banner on your site in minutes',
  points = DEFAULT_POINTS,
  intro,
}: {
  children: React.ReactNode
  heading?: string
  points?: string[]
  intro?: string
}) {
  return (
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="mx-auto flex min-h-dvh w-full max-w-[400px] flex-col px-5 py-6 sm:px-0 lg:py-8">
        <Logo />

        <main className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[400px]">{children}</div>
        </main>

        <footer className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
          <span>© {new Date().getFullYear()} Cookie Banner Generator</span>
          <Link href="/privacy-policy" className="underline-offset-4 transition-colors hover:text-foreground hover:underline">
            Privacy
          </Link>
          <Link href="/terms" className="underline-offset-4 transition-colors hover:text-foreground hover:underline">
            Terms
          </Link>
        </footer>
      </div>

      <aside
        aria-label="About Cookie Banner"
        className="relative hidden overflow-hidden rounded-3xl bg-[#2c3b3f] lg:sticky lg:top-3 lg:m-3 lg:block lg:h-[calc(100dvh-1.5rem)]"
      >
        <Image
          src="/images/auth/office.jpg"
          alt=""
          fill
          priority
          sizes="(min-width: 1024px) 52vw, 1px"
          className="object-cover object-[50%_35%]"
        />
        {/* Teal grade from the logo, deepening toward the copy. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(180deg,rgba(14,118,140,0.18)_0%,rgba(20,60,70,0.35)_45%,rgba(10,32,38,0.92)_100%)]"
        />

        <div className="absolute right-10 top-10 xl:right-14 xl:top-14">
          <BannerCard />
        </div>

        <div className="absolute inset-x-0 bottom-0 p-10 xl:p-14">
          <p className="max-w-[16ch] font-heading text-[40px] font-medium leading-[1.08] tracking-[-0.015em] text-white [text-wrap:balance]">
            {heading}
          </p>
          {intro && <p className="mt-4 max-w-md text-base leading-relaxed text-white/80">{intro}</p>}
          <ul className="mt-7 grid max-w-xl grid-cols-2 gap-x-6 gap-y-3">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-2.5 text-[14.5px] leading-snug text-white/90">
                <span className="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-white/15 text-white">
                  <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                </span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  )
}
