import Link from 'next/link'
import type { ReactNode } from 'react'

type Cta = { label: string; href: string; icon?: ReactNode }

/** Dark teal CTA card, same language as the home page final CTA. */
export function IntegrationFinalCta({
  note,
  title,
  body,
  primary,
  secondary,
}: {
  note?: string
  title: ReactNode
  body?: ReactNode
  primary: Cta
  secondary?: Cta
}) {
  return (
    <section className="bg-background px-5 py-20 md:px-8 md:py-28">
      <div className="mx-auto max-w-6xl rounded-3xl bg-[#0f2a31] p-8 text-center text-white sm:p-12 lg:p-16">
        {note ? (
          <p className="mb-5 inline-flex rounded-full border border-white/25 px-2.5 py-0.5 text-xs font-medium text-white/80">
            {note}
          </p>
        ) : null}
        <h2 className="mx-auto max-w-[24ch] text-balance text-3xl font-medium leading-[1.08] text-white sm:text-4xl md:text-5xl">
          {title}
        </h2>
        {body ? <p className="mx-auto mt-5 max-w-2xl text-pretty text-lg text-white/75">{body}</p> : null}
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href={primary.href}
            className="inline-flex h-12 items-center justify-center rounded-full bg-primary px-6 text-[15px] font-medium text-primary-foreground transition-[background-color,transform] duration-150 hover:bg-[hsl(var(--primary-hover))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:active:scale-[0.97]"
          >
            {primary.label}
            {primary.icon}
          </Link>
          {secondary ? (
            <Link
              href={secondary.href}
              className="inline-flex h-12 items-center justify-center rounded-full border border-white/30 px-6 text-[15px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:active:scale-[0.97]"
            >
              {secondary.label}
              {secondary.icon}
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  )
}
