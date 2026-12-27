import Link from 'next/link'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

type Cta = { label: string; href: string; icon?: ReactNode }

/** Soft inner-page hero: light teal wash, centered H1, one subcopy line, primary + outline buttons. */
export function InnerHero({
  eyebrow,
  logo,
  title,
  sub,
  primary,
  secondary,
  children,
}: {
  eyebrow?: string
  logo?: ReactNode
  title: ReactNode
  sub?: ReactNode
  primary?: Cta
  secondary?: Cta
  children?: ReactNode
}) {
  return (
    <section className="bg-[linear-gradient(180deg,#e3f2f4_0%,#ffffff_100%)] pb-14 pt-28 dark:bg-[linear-gradient(180deg,#0f2a31_0%,hsl(var(--background))_100%)] md:pb-20 md:pt-36">
      <div className="mx-auto flex max-w-6xl flex-col items-center px-5 text-center md:px-8">
        {logo ? <div className="mb-5">{logo}</div> : null}
        {eyebrow ? (
          <p className="mb-4 inline-flex rounded-full border border-border bg-background/70 px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.03em] text-muted-foreground">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="max-w-[22ch] text-balance text-4xl font-medium leading-[1.08] text-foreground sm:text-5xl md:text-[3.5rem]">
          {title}
        </h1>
        {sub ? (
          <p className="mt-5 max-w-2xl text-pretty text-base text-muted-foreground sm:text-lg">{sub}</p>
        ) : null}
        {primary || secondary ? (
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
            {primary ? (
              <Button asChild size="lg">
                <Link href={primary.href}>
                  {primary.label}
                  {primary.icon}
                </Link>
              </Button>
            ) : null}
            {secondary ? (
              <Button asChild size="lg" variant="outline">
                <Link href={secondary.href}>
                  {secondary.label}
                  {secondary.icon}
                </Link>
              </Button>
            ) : null}
          </div>
        ) : null}
        {children}
      </div>
    </section>
  )
}
