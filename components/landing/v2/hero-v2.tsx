'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

export function HeroV2() {
  const router = useRouter()
  const [url, setUrl] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!url) return
    setSubmitting(true)
    let normalized = url.trim()
    if (!normalized.startsWith('http://') && !normalized.startsWith('https://')) {
      normalized = `https://${normalized}`
    }
    router.push(`/builder?url=${encodeURIComponent(normalized)}`)
  }

  return (
    <section className="relative overflow-hidden bg-navy text-white">
      <GridBackdrop />

      <div className="relative mx-auto max-w-[1312px] px-5 pt-16 text-center md:px-8 md:pt-24">
        <h1 className="mx-auto max-w-[15ch] font-heading text-[44px] font-[515] leading-[1.02] tracking-[-0.01em] text-white sm:text-6xl lg:text-[72px]">
          Free Cookie Banner Generator for Canada.
        </h1>

        <p className="mx-auto mt-6 max-w-[60ch] text-lg leading-relaxed text-white/80 md:text-xl">
          Build a cookie banner for{' '}
          <strong className="font-medium text-white">PIPEDA, Quebec Law&nbsp;25, GDPR, and CCPA</strong>{' '}
          consent choices. Match your brand, then paste one script on{' '}
          <Link href="/integrations/wordpress" className="text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">WordPress</Link>,{' '}
          <Link href="/integrations/shopify" className="text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">Shopify</Link>
          , or any site. Free for one banner. Pro is $99 once, or $99/year.
        </p>

        <form onSubmit={handleSubmit} className="mx-auto mt-9 flex max-w-xl flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="yourdomain.com"
            aria-label="Your website"
            inputMode="url"
            className="h-14 w-full min-w-0 rounded-md border border-white/20 bg-white px-4 text-base text-black placeholder:text-muted-foreground sm:flex-1"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-14 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-registry px-6 font-mono text-[15px] font-medium uppercase text-white hover:bg-[hsl(233_75%_48%)] disabled:opacity-60 focus-visible:outline-sky"
          >
            {submitting ? 'Loading…' : 'Build my banner — free'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        <p className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 font-mono text-xs uppercase text-white/70">
          <span>No signup</span>
          <span aria-hidden="true" className="text-sky">+</span>
          <span>No credit card</span>
          <span aria-hidden="true" className="text-sky">+</span>
          <span>Copy-paste install</span>
          <span aria-hidden="true" className="text-sky">+</span>
          <span>Built in Canada · 16 banner languages</span>
        </p>

        <p className="mt-4 text-sm text-white/75">
          Not sure what you&apos;re setting?{' '}
          <Link href="/tools/cookie-scanner" className="font-medium text-white underline underline-offset-4">
            Scan your cookies first
          </Link>
        </p>
      </div>

      {/* The console straddles the navy field and the white page below it. */}
      <div className="relative mt-14 bg-[linear-gradient(to_bottom,transparent_55%,#fff_55%)] px-5 pb-16 md:mt-20 md:px-8 md:pb-24">
        <ConsentConsole />
      </div>
    </section>
  )
}

/** Cross-grid with registration marks: flat, decorative, behind everything. */
function GridBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 bg-[linear-gradient(hsl(var(--registry)/0.22)_1px,transparent_1px),linear-gradient(90deg,hsl(var(--registry)/0.22)_1px,transparent_1px)] bg-[size:72px_72px] [mask-image:linear-gradient(to_bottom,black_30%,transparent_85%)]" />
      <div className="absolute inset-y-0 left-[max(20px,calc(50%-656px))] w-px bg-white/15" />
      <div className="absolute inset-y-0 right-[max(20px,calc(50%-656px))] w-px bg-white/15" />
      {[
        'left-[12%] top-[18%]',
        'right-[14%] top-[12%]',
        'left-[22%] top-[58%]',
        'right-[9%] top-[48%]',
      ].map((pos) => (
        <span key={pos} className={`absolute hidden font-mono text-lg leading-none text-white/60 md:block ${pos}`}>+</span>
      ))}
    </div>
  )
}

type Choice = 'pending' | 'accepted' | 'refused'

const ROWS: { name: string; category: string; consent: boolean }[] = [
  { name: 'Session cookie', category: 'Necessary', consent: false },
  { name: 'Google Analytics 4', category: 'Analytics', consent: true },
  { name: 'Meta Pixel', category: 'Marketing', consent: true },
  { name: 'Hotjar', category: 'Analytics', consent: true },
]

/**
 * Example only: what the banner does on a visitor's first page view. Buttons
 * are live so the visitor can see scripts wait for a choice.
 */
function ConsentConsole() {
  const [choice, setChoice] = useState<Choice>('pending')
  const allowed = (needsConsent: boolean) => !needsConsent || choice === 'accepted'

  return (
    <div className="relative mx-auto max-w-[1040px] rounded-md border border-sky bg-registry p-3 text-left text-white sm:p-5">
      <div className="flex items-center justify-between gap-4 px-1 pb-3 font-mono text-xs uppercase">
        <span>Consent check · yourdomain.com · visitor in Quebec</span>
        <span className="text-sky">Example</span>
      </div>

      <div className="grid gap-3 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* The banner the visitor sees */}
        <div className="flex flex-col justify-between gap-6 rounded-[2px] bg-white p-5 text-black">
          <div>
            <p className="font-mono text-[11px] uppercase text-muted-foreground">Banner · Law 25 · Français</p>
            <p className="mt-3 text-lg font-medium">Nous utilisons des témoins</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Pour mesurer l&apos;audience et personnaliser les publicités. Rien n&apos;est chargé avant votre choix.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setChoice('accepted')}
              aria-pressed={choice === 'accepted'}
              className="flex-1 rounded-md bg-navy px-3 py-2.5 font-mono text-xs font-medium uppercase text-white hover:bg-[hsl(var(--primary-hover))]"
            >
              Accepter
            </button>
            <button
              type="button"
              onClick={() => setChoice('refused')}
              aria-pressed={choice === 'refused'}
              className="flex-1 rounded-md border border-steel px-3 py-2.5 font-mono text-xs font-medium uppercase hover:border-black"
            >
              Refuser
            </button>
          </div>
        </div>

        {/* What the script does with each tag */}
        <div className="rounded-[2px] bg-white text-black" aria-live="polite">
          <div className="grid grid-cols-[1fr_auto] border-b border-rule px-4 py-2.5 font-mono text-[11px] uppercase text-muted-foreground sm:grid-cols-[1fr_8rem_auto]">
            <span>Script</span>
            <span className="hidden sm:block">Category</span>
            <span>Status</span>
          </div>
          {ROWS.map((row) => {
            const ok = allowed(row.consent)
            return (
              <div key={row.name} className="grid grid-cols-[1fr_auto] items-center border-b border-rule px-4 py-3 text-[15px] last:border-b-0 sm:grid-cols-[1fr_8rem_auto]">
                <span className="font-medium">{row.name}</span>
                <span className="hidden text-sm text-muted-foreground sm:block">{row.category}</span>
                <span className={`font-mono text-[11px] uppercase text-black`}>
                  <span aria-hidden="true" className={`mr-2 inline-block h-2 w-2 ${ok ? 'bg-teal' : 'border border-black'}`} />
                  {ok ? 'Loaded' : choice === 'refused' ? 'Blocked' : 'Waiting for choice'}
                </span>
              </div>
            )
          })}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-mint px-4 py-3 font-mono text-[11px] uppercase">
            <span>Google Consent Mode v2</span>
            <span>ad_storage: {choice === 'accepted' ? 'granted' : 'denied'} · analytics_storage: {choice === 'accepted' ? 'granted' : 'denied'}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
