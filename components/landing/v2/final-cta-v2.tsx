import Link from 'next/link'

export function FinalCtaV2() {
  return (
    <section className="relative overflow-hidden bg-navy text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(hsl(var(--registry)/0.22)_1px,transparent_1px),linear-gradient(90deg,hsl(var(--registry)/0.22)_1px,transparent_1px)] bg-[size:72px_72px] [mask-image:linear-gradient(to_top,black_20%,transparent_90%)]"
      />
      <div className="relative mx-auto max-w-[1312px] px-5 py-24 text-center md:px-8 lg:py-32">
        <h2 className="mx-auto max-w-[20ch] font-heading text-4xl font-[515] leading-[1.04] tracking-[-0.01em] text-white sm:text-5xl lg:text-[64px]">
          Stop renting compliance. Build it once, in 5&nbsp;minutes.
        </h2>
        <p className="mx-auto mt-6 max-w-xl text-lg text-white/75">
          No signup, no credit card. The free plan covers PIPEDA, Law 25, GDPR &amp; CCPA — and you can always upgrade later.
        </p>
        <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="#builder"
            className="inline-flex h-14 items-center justify-center rounded-md bg-white px-6 font-mono text-[15px] font-medium uppercase text-navy hover:bg-sky"
          >
            Build my banner — free
          </Link>
          <Link
            href="#pricing"
            className="inline-flex h-14 items-center justify-center rounded-md border border-white/60 px-6 font-mono text-[15px] font-medium uppercase text-white hover:border-white"
          >
            See pricing
          </Link>
        </div>
      </div>
    </section>
  )
}
