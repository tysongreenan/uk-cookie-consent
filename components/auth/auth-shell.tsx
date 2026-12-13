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
      className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <>
        <img src="/logos/logo.svg" alt="Cookie Banner" className={`${className} dark:hidden`} />
        <img src="/logos/logo-dark.svg" alt="Cookie Banner" className={`${className} hidden dark:block`} />
      </>
    </Link>
  )
}

/*
 * Shared frame for sign in, sign up and password pages. After the ToDesktop
 * contact page: pastel wash with plain facts on the left (desktop only),
 * the form in a white card on the right. Phones get the logo and the card.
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
    <div className="min-h-screen w-full lg:grid lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between wash-pastel p-12 lg:flex xl:p-16">
        <Logo />

        <div className="max-w-md">
          <p className="font-heading text-[40px] font-semibold leading-[1.08] tracking-[-0.015em] text-foreground">
            {heading}
          </p>
          {intro && <p className="mt-4 text-base leading-relaxed text-muted-foreground">{intro}</p>}
          <ul className="mt-8 space-y-3.5">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-3 text-[15px] text-foreground">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                </span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center gap-5 text-sm text-muted-foreground">
          <Link href="/privacy-policy" className="underline-offset-4 hover:text-foreground hover:underline">
            Privacy
          </Link>
          <Link href="/terms" className="underline-offset-4 hover:text-foreground hover:underline">
            Terms
          </Link>
        </div>
      </aside>

      <main className="flex min-h-screen flex-col items-center justify-center bg-muted/60 px-4 py-8 sm:px-8 lg:min-h-0">
        <div className="mb-6 lg:hidden">
          <Logo />
        </div>
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-[0_10px_30px_-15px_rgba(15,23,60,0.25)] sm:p-8">
          {children}
        </div>
      </main>
    </div>
  )
}
