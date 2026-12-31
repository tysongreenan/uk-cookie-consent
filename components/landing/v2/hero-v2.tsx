'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight, Code2, Palette, ScrollText, SlidersHorizontal } from 'lucide-react'
import { PLATFORMS } from './platform-strip'
import { byPricing, NOW } from '@/lib/pricing-words'

/*
 * Homepage hero, after ToDesktop (Mobbin): sky gradient, centered headline,
 * one action, then the product itself in a window with hand-written notes and
 * a dock of platforms underneath.
 */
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
    <section className="relative -mt-[68px] overflow-hidden bg-[linear-gradient(180deg,#143c46_0%,#176576_30%,#3f8f9e_48%,#bfe0e6_64%,#eef7f8_80%,#ffffff_100%)] dark:bg-[linear-gradient(180deg,#0c2329_0%,#12404b_30%,#175a69_48%,#0f2f37_68%,hsl(var(--background))_88%)]">
      {/* Faint frame lines, as on the reference */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden md:block">
        <div className="absolute inset-x-[max(16px,calc(50%-600px))] bottom-40 top-24 rounded-[28px] border border-white/15" />
        <div className="absolute inset-x-[max(32px,calc(50%-520px))] bottom-56 top-40 rounded-[24px] border border-white/10" />
      </div>

      <div className="relative mx-auto max-w-[1200px] px-5 pt-[124px] text-center md:px-8 md:pt-[148px]">
        <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.03em] text-white">
          <span className="h-1.5 w-1.5 rounded-full bg-[#7CF0B1]" aria-hidden="true" />
          Built in Canada · 16 banner languages
        </p>

        <h1 className="mx-auto mt-6 max-w-[21ch] text-[40px] font-medium leading-[1.08] tracking-[-0.015em] text-white sm:text-6xl lg:text-[74px]">
          Free Cookie Banner Generator for Canada.
        </h1>

        <p className="mx-auto mt-5 max-w-[58ch] text-base leading-relaxed text-white/85 md:text-lg">
          Build a cookie banner for{' '}
          <strong className="font-medium text-white">PIPEDA, Quebec Law&nbsp;25, GDPR, and CCPA</strong>{' '}
          consent choices. Match your brand, then paste one script on{' '}
          <Link href="/integrations/wordpress" className="text-white underline decoration-white/50 underline-offset-4 hover:decoration-white">WordPress</Link>,{' '}
          <Link href="/integrations/shopify" className="text-white underline decoration-white/50 underline-offset-4 hover:decoration-white">Shopify</Link>
          , or any site. Free for one banner. {byPricing('Pro is $99 once, or $99/year.', `Paid plans from ${NOW.starter}.`)}
        </p>

        <form
          onSubmit={handleSubmit}
          className="theme-light mx-auto mt-8 flex max-w-[560px] flex-col gap-2 rounded-2xl bg-white p-2 shadow-[0_10px_40px_-12px_rgba(8,45,55,0.45)] sm:flex-row sm:items-center sm:rounded-full sm:pl-5"
        >
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="yourdomain.com"
            aria-label="Your website"
            inputMode="url"
            className="h-12 w-full min-w-0 rounded-xl bg-transparent px-3 text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:flex-1 sm:px-0"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-primary px-5 text-sm font-medium text-white shadow-cta transition-colors hover:bg-[hsl(var(--primary-hover))] disabled:opacity-60"
          >
            {submitting ? 'Loading…' : 'Build my banner — free'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        <p className="mt-4 text-sm text-white/85">
          No signup · No credit card · Copy-paste install ·{' '}
          <Link href="/tools/cookie-scanner" className="font-medium text-white underline underline-offset-4">
            Scan your cookies first
          </Link>
        </p>
      </div>

      <div className="relative mx-auto mt-12 max-w-[1100px] px-4 pb-16 md:mt-16 md:px-8 md:pb-24">
        <div className="relative">
          <NotesAndWindow />
        </div>

        <div className="relative z-10 -mt-7 flex flex-col items-center">
          <nav
            aria-label="Install guides"
            className="flex max-w-full gap-2 overflow-x-auto rounded-2xl border border-white/10 bg-[#0f2a31]/95 p-2 shadow-[0_18px_40px_-16px_rgba(8,40,48,0.6)]"
          >
            {PLATFORMS.map((p) => (
              <Link
                key={p.name}
                href={p.href}
                title={`Install on ${p.name}`}
                aria-label={`Install on ${p.name}`}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-[#0f2a31] transition-transform hover:-translate-y-0.5 [&_svg]:h-5 [&_svg]:w-5"
              >
                {p.icon}
              </Link>
            ))}
          </nav>
          <p className="mt-3 font-hand text-xl text-muted-foreground">One script tag, any of these</p>
        </div>
      </div>
    </section>
  )
}

function NotesAndWindow() {
  return (
    <>
      <Note className="right-[calc(100%+4px)] top-[16%] -rotate-6 text-left" arrow="right">
        Pick a law,<br />the banner rewrites itself
      </Note>
      <Note className="left-[calc(100%+4px)] top-[40%] rotate-3 text-right" arrow="left">
        What your visitors see
      </Note>
      <BuilderWindow />
    </>
  )
}

function Note({
  children,
  className,
  arrow,
}: {
  children: React.ReactNode
  className: string
  arrow: 'left' | 'right'
}) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute z-20 hidden w-40 font-hand text-[22px] leading-tight text-[#12343d] dark:text-white/80 min-[1380px]:block ${className}`}>
      {children}
      <svg
        viewBox="0 0 80 40"
        className={`mt-1 h-8 w-16 ${arrow === 'left' ? 'ml-auto -scale-x-100' : ''}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      >
        <path d="M4 6c14 22 38 28 66 24" />
        <path d="M62 22l9 8-11 4" />
      </svg>
    </div>
  )
}

type Law = 'pipeda' | 'law25' | 'gdpr' | 'ccpa'

const LAWS: { id: Law; label: string }[] = [
  { id: 'pipeda', label: 'PIPEDA' },
  { id: 'law25', label: 'Law 25' },
  { id: 'gdpr', label: 'GDPR' },
  { id: 'ccpa', label: 'CCPA' },
]

const COPY: Record<Law, { title: string; body: string; buttons: string[] }> = {
  pipeda: {
    title: 'We use cookies',
    body: 'We use cookies to run this site and, with your OK, to measure visits and show ads.',
    buttons: ['Accept all', 'Reject', 'Preferences'],
  },
  law25: {
    title: 'Nous utilisons des témoins',
    body: 'Nous utilisons des témoins pour faire fonctionner le site et, avec votre accord, mesurer les visites.',
    buttons: ['Tout accepter', 'Tout refuser', 'Préférences'],
  },
  gdpr: {
    title: 'Your privacy choices',
    body: 'Analytics and marketing cookies stay off until you choose. You can change this any time.',
    buttons: ['Accept all', 'Reject all', 'Customize'],
  },
  ccpa: {
    title: 'Your privacy choices',
    body: 'We share some data with ad partners. You can opt out of the sale or sharing of your information.',
    buttons: ['Do Not Sell or Share', 'OK'],
  },
}

const STEPS = [
  { label: 'Brand & preview', icon: Palette },
  { label: 'Customize', icon: SlidersHorizontal },
  { label: 'Scripts', icon: ScrollText },
  { label: 'Get code', icon: Code2 },
]

/** Example only: the builder's main controls with a live banner preview. */
function BuilderWindow() {
  const [law, setLaw] = useState<Law>('law25')
  const [dark, setDark] = useState(false)
  const copy = COPY[law]

  return (
    <figure className="theme-light relative overflow-hidden rounded-3xl border border-white/60 bg-white p-0 text-left shadow-[0_40px_80px_-30px_rgba(8,45,55,0.55)]">
      <figcaption className="sr-only">Example of the cookie banner builder</figcaption>

      {/* Window chrome */}
      <div className="flex h-10 items-center gap-2 border-b border-border bg-muted px-4">
        <span className="h-3 w-3 rounded-full bg-[#ff5f57]" aria-hidden="true" />
        <span className="h-3 w-3 rounded-full bg-[#febc2e]" aria-hidden="true" />
        <span className="h-3 w-3 rounded-full bg-[#28c840]" aria-hidden="true" />
        <span className="mx-auto hidden rounded-md bg-background px-3 py-0.5 text-xs text-muted-foreground sm:block">cookie-banner.ca/builder</span>
        <span className="ml-auto rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
          Example
        </span>
      </div>

      <div className="grid md:grid-cols-[180px_minmax(0,1fr)_minmax(0,1.25fr)]">
        {/* Steps rail */}
        <ol className="hidden space-y-1 border-r border-border bg-muted/50 p-3 md:block">
          {STEPS.map((s, i) => (
            <li
              key={s.label}
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm ${
                i === 0 ? 'bg-background font-medium text-foreground ring-1 ring-border' : 'text-muted-foreground'
              }`}
            >
              <s.icon className={`h-4 w-4 ${i === 0 ? 'text-primary' : ''}`} aria-hidden="true" />
              {s.label}
            </li>
          ))}
        </ol>

        {/* Controls */}
        <div className="space-y-5 border-b border-border p-4 md:border-b-0 md:border-r md:p-5">
          <fieldset>
            <legend className="text-xs font-medium text-muted-foreground">Consent law</legend>
            <div className="mt-2 grid grid-cols-4 gap-1 rounded-lg bg-muted p-1">
              {LAWS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  aria-pressed={law === l.id}
                  onClick={() => setLaw(l.id)}
                  className={`rounded-md px-1 py-1.5 text-xs font-medium transition-colors sm:text-[13px] ${
                    law === l.id ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="hidden sm:block">
            <legend className="text-xs font-medium text-muted-foreground">Theme</legend>
            <div className="mt-2 flex gap-2">
              {[
                { on: false, label: 'Light', swatch: 'bg-white' },
                { on: true, label: 'Dark', swatch: 'bg-[#111827]' },
              ].map((t) => (
                <button
                  key={t.label}
                  type="button"
                  aria-pressed={dark === t.on}
                  onClick={() => setDark(t.on)}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-[13px] ${
                    dark === t.on ? 'border-primary text-foreground ring-1 ring-primary' : 'border-border text-muted-foreground'
                  }`}
                >
                  <span className={`h-3.5 w-3.5 rounded-full border border-border ${t.swatch}`} aria-hidden="true" />
                  {t.label}
                </button>
              ))}
            </div>
          </fieldset>

          <dl className="hidden grid-cols-2 gap-3 text-[13px] sm:grid">
            <div className="rounded-lg border border-border p-2.5">
              <dt className="text-xs text-muted-foreground">Language</dt>
              <dd className="mt-0.5 font-medium">{law === 'law25' ? 'Français (Québec)' : 'English'}</dd>
            </div>
            <div className="rounded-lg border border-border p-2.5">
              <dt className="text-xs text-muted-foreground">Before a choice</dt>
              <dd className="mt-0.5 font-medium">{law === 'ccpa' ? 'Scripts run' : 'Scripts wait'}</dd>
            </div>
          </dl>
        </div>

        {/* Live preview */}
        <div className="relative min-h-[300px] bg-[#eef4f5] p-4 md:min-h-[360px] md:p-6">
          <div aria-hidden="true" className="space-y-3 rounded-xl bg-white p-4">
            <div className="h-3 w-24 rounded-full bg-[#dde8ea]" />
            <div className="h-6 w-3/4 rounded-md bg-[#e6eff0]" />
            <div className="h-3 w-full rounded-full bg-[#eef4f5]" />
            <div className="h-3 w-5/6 rounded-full bg-[#eef4f5]" />
            <div className="grid grid-cols-3 gap-2 pt-2">
              <div className="h-14 rounded-lg bg-[#eef4f5]" />
              <div className="h-14 rounded-lg bg-[#eef4f5]" />
              <div className="h-14 rounded-lg bg-[#eef4f5]" />
            </div>
          </div>

          <div
            aria-live="polite"
            className={`absolute inset-x-4 bottom-4 rounded-xl border p-4 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.35)] md:inset-x-6 md:bottom-6 ${
              dark ? 'border-white/10 bg-[#111827] text-white' : 'border-border bg-white text-foreground'
            }`}
          >
            <p className="text-sm font-semibold">{copy.title}</p>
            <p className={`mt-1 text-[13px] leading-snug ${dark ? 'text-white/75' : 'text-muted-foreground'}`}>{copy.body}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {copy.buttons.map((b, i) => (
                <span
                  key={b}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                    i === 0
                      ? 'bg-primary text-white'
                      : dark
                        ? 'border border-white/20 text-white'
                        : 'border border-border text-foreground'
                  }`}
                >
                  {b}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </figure>
  )
}
