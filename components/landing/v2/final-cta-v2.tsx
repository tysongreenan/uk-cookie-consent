import Link from 'next/link'

export function FinalCtaV2() {
  return (
    <section className="bg-background px-5 pb-20 pt-10 md:px-8 lg:pb-28">
      <div className="mx-auto max-w-[1312px] overflow-hidden rounded-3xl bg-[#0f2a31] text-white">
        <div className="grid items-center gap-10 p-7 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14 lg:p-14">
          <div>
            <h2 className="text-balance text-4xl font-medium leading-[1.06] tracking-[-0.015em] text-white sm:text-5xl">
              Stop renting compliance. Build it once, in 5&nbsp;minutes.
            </h2>
            <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-white/75">
              No signup, no credit card. The free plan includes PIPEDA, Law 25, GDPR &amp; CCPA consent modes — and you can always upgrade later.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="#builder"
                className="inline-flex h-12 items-center justify-center rounded-lg bg-primary px-6 text-[15px] font-medium text-primary-foreground transition-colors hover:bg-[hsl(var(--primary-hover))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Build my banner — free
              </Link>
              <Link
                href="#pricing"
                className="inline-flex h-12 items-center justify-center rounded-lg border border-white/30 px-6 text-[15px] font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                See pricing
              </Link>
            </div>
          </div>

          {/* Simplified static copy of the hero window. Example only. */}
          <figure aria-hidden="true" className="theme-light overflow-hidden rounded-2xl border border-white/20 bg-white text-left shadow-[0_30px_60px_-25px_rgba(0,0,0,0.6)]">
            <div className="flex h-9 items-center gap-2 border-b border-border bg-muted px-4">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
              <span className="ml-auto rounded-full border border-border bg-background px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                Example
              </span>
            </div>
            <div className="relative h-56 bg-[linear-gradient(180deg,#eef6f7,#ffffff)] p-4 sm:h-64">
              <div className="space-y-2">
                <div className="h-2.5 w-2/5 rounded-full bg-border" />
                <div className="h-2.5 w-3/5 rounded-full bg-border/70" />
                <div className="h-2.5 w-1/2 rounded-full bg-border/70" />
              </div>
              <div className="absolute inset-x-4 bottom-4 rounded-xl border border-border bg-white p-4 shadow-[0_10px_30px_-15px_rgba(15,23,60,0.35)]">
                <p className="text-sm font-semibold text-foreground">We use cookies</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  We use cookies to run this site and, with your OK, to measure visits.
                </p>
                <div className="mt-3 flex gap-2">
                  <span className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">Accept all</span>
                  <span className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground">Reject</span>
                  <span className="rounded-md px-3 py-1.5 text-xs text-muted-foreground">Preferences</span>
                </div>
              </div>
            </div>
          </figure>
        </div>
      </div>
    </section>
  )
}
