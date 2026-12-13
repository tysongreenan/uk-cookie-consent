export function BuilderHeader() {
  return (
    <section
      id="builder"
      className="bg-background pt-20 lg:pt-24"
      aria-label="Banner builder introduction"
    >
      <div className="container mx-auto max-w-[1320px] px-6 pb-10 text-center">
        <h2 className="text-balance text-4xl font-semibold leading-[1.06] tracking-[-0.025em] text-foreground sm:text-5xl">
          Build your first cookie banner in 60 seconds.
        </h2>
        <p className="mx-auto mt-4 max-w-[520px] text-base leading-relaxed text-muted-foreground">
          Pick a layout, type your company name, drop in brand colours. The preview is the real banner — what you see is what gets installed.
        </p>
      </div>
    </section>
  )
}

export function BuilderFooter() {
  const steps: { n: number; t: React.ReactNode }[] = [
    { n: 1, t: 'Pick a template' },
    { n: 2, t: 'Customize colors & copy' },
    { n: 3, t: 'Add tracking scripts' },
    { n: 4, t: 'Copy the snippet' },
    {
      n: 5,
      t: (
        <>
          Paste before{' '}
          <code className="rounded bg-muted px-1 py-px font-mono text-[11.5px]">
            &lt;/body&gt;
          </code>
        </>
      ),
    },
  ]

  return (
    <section className="bg-background pb-20 lg:pb-24" aria-label="Quick setup overview">
      <div className="mx-auto max-w-[1100px] px-5 md:px-8">
        <div className="flex flex-wrap justify-center gap-2 text-sm text-muted-foreground">
          {[
            'No signup wall',
            'Real-time preview',
            'Copy & paste install',
            'Works on any CMS',
            'Bilingual EN / FR',
          ].map((label) => (
            <span
              key={label}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5"
            >
              <span aria-hidden="true" className="font-semibold text-primary">✓</span>
              {label}
            </span>
          ))}
        </div>
        <div className="mt-8 rounded-2xl border border-border bg-muted/60 p-6 lg:px-8">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
            <span className="text-lg font-semibold tracking-[-0.01em] text-foreground">
              Five steps. About five minutes.
            </span>
            <span className="text-sm text-muted-foreground">~5 min, no code</span>
          </div>
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {steps.map((s) => (
              <li key={s.n} className="flex items-center gap-3 rounded-xl bg-background p-3 text-sm text-foreground">
                <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                  {s.n}
                </span>
                <span className="leading-snug">{s.t}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
