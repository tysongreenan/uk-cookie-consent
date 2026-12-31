import { ReactNode } from 'react'
import { SectionHead } from './section-head'
import { FULL_PRO } from '@/lib/pricing-words'
import { BANNER_KB } from '@/lib/banner-size'

const MODES = [
  { law: 'PIPEDA', where: 'Canada' },
  { law: 'Law 25', where: 'Quebec · Pro geo rule' },
  { law: 'GDPR', where: 'European Union' },
  { law: 'CCPA', where: 'California' },
]

const LANGS = ['EN', 'FR', 'ES', 'DE', 'PT', 'IT', 'NL', 'SV', 'DA', 'JA', 'ZH', 'KO', 'AR', 'HI', 'NB', 'FI']

const STATS = [
  { label: 'Accept all', value: '72.4%' },
  { label: 'Reject', value: '14.1%' },
  { label: 'Custom', value: '13.5%' },
]

const MORE = [
  'Google Consent Mode v2',
  'Google Tag Manager template',
  'Script blocking until opt-in',
  'Privacy policy generator',
  'Consent analytics',
  'Geo rules',
  'Consent logs',
  'Accessibility menu',
  'Team members',
  'Cookie scanner',
]

function Card({
  title,
  children,
  visual,
  className = '',
}: {
  title: string
  children: ReactNode
  visual: ReactNode
  className?: string
}) {
  return (
    <article className={`flex flex-col rounded-2xl border border-border bg-muted/60 p-6 text-center md:p-7 ${className}`}>
      <h3 className="text-xl font-medium tracking-[-0.015em] text-foreground">{title}</h3>
      <p className="mx-auto mt-2 max-w-[44ch] text-[15px] leading-relaxed text-muted-foreground">{children}</p>
      <div className="mt-6 flex flex-1 items-center justify-center md:pt-6">{visual}</div>
    </article>
  )
}

/** Six capabilities as light cards, each with a tiny illustration, then a pill strip of more. */
export function FeaturesBentoV2() {
  return (
    <section id="features" className="bg-background py-20 lg:py-28">
      <div className="mx-auto max-w-[1200px] px-5 md:px-8">
        <SectionHead
          title="What the banner handles for you"
          lede={`Consent modes, one hosted script, 16 languages, and an accessibility menu. Consent logs are on ${FULL_PRO}.`}
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-6">
          <Card
            className="md:col-span-3"
            title="A consent mode for each region"
            visual={
              <dl className="w-full max-w-[380px] rounded-xl bg-background p-1.5 text-left shadow-[0_10px_30px_-15px_rgba(15,23,60,0.25)]">
                {MODES.map((m, i) => (
                  <div key={m.law} className="flex items-center justify-between gap-3 rounded-lg px-3 py-2">
                    <div>
                      <dt className="text-sm font-medium text-foreground">{m.law}</dt>
                      <dd className="text-xs text-muted-foreground">{m.where}</dd>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`relative h-5 w-9 shrink-0 rounded-full ${i === 1 ? 'bg-primary' : 'bg-border'}`}
                    >
                      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm ${i === 1 ? 'right-0.5' : 'left-0.5'}`} />
                    </span>
                  </div>
                ))}
              </dl>
            }
          >
            Modes for Canada, the EU, and California change the default copy and whether the banner waits for opt-in. Quebec Law 25 is a Pro geo rule you set. You choose how long the choice is stored. A mode is not a legal opinion.
          </Card>

          <Card
            className="md:col-span-3"
            title="Install with one line of code"
            visual={
              <pre
                aria-label="Install snippet"
                className="w-full max-w-[420px] whitespace-pre-wrap break-all rounded-xl bg-[#0f2a31] p-4 text-left font-mono text-[12.5px] leading-relaxed text-[#cfe9ec]"
              >
{`<script src="https://www.cookie-banner.ca/api/v1/banner.js?id=YOUR_BANNER_ID" async></script>`}
              </pre>
            }
          >
            Paste the snippet into <code className="rounded bg-background px-1 py-px font-mono text-[13px] text-foreground">&lt;head&gt;</code>. Works on WordPress, Shopify, raw HTML.
          </Card>

          <Card
            className="md:col-span-3"
            title="Accept and reject rates"
            visual={
              <div className="w-full max-w-[420px]">
                <dl className="grid grid-cols-3 gap-2">
                  {STATS.map((s) => (
                    <div key={s.label} className="rounded-xl bg-background p-3 text-left shadow-[0_10px_30px_-15px_rgba(15,23,60,0.25)]">
                      <dt className="text-xs text-muted-foreground">{s.label}</dt>
                      <dd className="mt-1 text-2xl font-semibold tracking-[-0.015em] text-foreground">{s.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-2 text-right"><span className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">Example</span></p>
              </div>
            }
          >
            Example only, not live customer data. Pro analytics can split accepts and rejects by country and device. There is no banner A/B test.
          </Card>

          <Card
            className="md:col-span-3"
            title="A different banner by region"
            visual={
              <ul className="w-full max-w-[380px] space-y-2 text-left text-sm">
                {['Quebec → Law 25, French', 'EU → GDPR opt-in', 'California → CCPA'].map((r) => (
                  <li key={r} className="flex items-center gap-2.5 rounded-full bg-background px-4 py-2 text-foreground shadow-[0_10px_30px_-15px_rgba(15,23,60,0.25)]">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-primary" />
                    {r}
                  </li>
                ))}
              </ul>
            }
          >
            Pro only. You write the rule, for example Quebec, the EU, or California. The banner does not detect a statute on its own.
          </Card>

          <Card
            className="md:col-span-3"
            title="EN, FR, plus 14 languages."
            visual={
              <ul className="flex max-w-[420px] flex-wrap justify-center gap-1.5" aria-label="Banner languages">
                {LANGS.map((l, i) => (
                  <li
                    key={l}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${i < 2 ? 'bg-primary text-primary-foreground' : 'bg-background text-foreground ring-1 ring-border'}`}
                  >
                    {l}
                  </li>
                ))}
              </ul>
            }
          >
            English, French, and 14 more. The banner can follow the browser language. French text alone does not satisfy Law 25.
          </Card>

          <Card
            className="md:col-span-3"
            title={`About ${BANNER_KB} KB, loaded async.`}
            visual={
              <p className="flex items-baseline gap-1 text-[64px] font-semibold leading-none tracking-[-0.015em] text-foreground">
                {BANNER_KB}<span className="text-lg font-medium text-muted-foreground">KB</span>
              </p>
            }
          >
            One script tag, so it does not block HTML parsing. Scripts you add stay gated by consent.
          </Card>
        </div>

        <ul className="mt-6 flex flex-wrap justify-center gap-2" aria-label="More features">
          {MORE.map((f) => (
            <li key={f} className="rounded-full border border-border bg-background px-4 py-2 text-sm text-foreground">
              {f}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
