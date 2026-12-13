import { SectionHead } from './section-head'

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

/** Six capabilities in one joined grid: 1px rules between cells, no gaps, no rounding. */
export function FeaturesBentoV2() {
  return (
    <section id="features" className="bg-background py-20 lg:py-28">
      <div className="mx-auto max-w-[1312px] px-5 md:px-8">
        <SectionHead
          title="The boring stuff, handled."
          lede="Consent modes, one hosted script, 16 languages, and an accessibility menu. Consent logs are on Pro Annual and Enterprise."
        />

        <div className="grid grid-cols-1 gap-px border border-rule bg-rule md:grid-cols-6">
          {/* Compliance modes: the large teal capability surface */}
          <article className="flex flex-col bg-teal p-6 text-white md:col-span-3 md:row-span-2 md:p-8">
            <h3 className="font-heading text-3xl font-[515] leading-[1.1] tracking-[-0.01em] text-white">
              Four privacy laws. One toggle each.
            </h3>
            <p className="mt-3 max-w-[46ch] text-white/85">
              Modes for Canada, the EU, and California change the default copy and whether the banner waits for opt-in. Quebec Law 25 is a Pro geo rule you set. You choose how long the choice is stored. A mode is not a legal opinion.
            </p>
            <dl className="mt-8 border-t border-white/30 md:mt-auto">
              {MODES.map((m) => (
                <div key={m.law} className="flex items-baseline justify-between gap-4 border-b border-white/30 py-4">
                  <dt className="font-mono text-sm font-medium uppercase">{m.law}</dt>
                  <dd className="text-[15px] text-white/90">{m.where}</dd>
                </div>
              ))}
            </dl>
          </article>

          {/* Install: carbon card with the real snippet */}
          <article className="flex flex-col bg-carbon p-6 text-white md:col-span-3 md:p-8">
            <h3 className="text-2xl font-medium text-white">Paste one line. Done.</h3>
            <p className="mt-2 max-w-[46ch] text-white/75">
              Drop the snippet before <code className="font-mono text-sm text-sky">&lt;/body&gt;</code>. Works on WordPress, Shopify, raw HTML.
            </p>
            <pre
              aria-label="Install snippet"
              className="mt-6 overflow-x-auto border border-white/15 p-4 font-mono text-[13px] leading-relaxed text-sky md:mt-auto"
            >
{`<script src="https://www.cookie-banner.ca/api/v1/banner.js?id=YOUR_BANNER_ID" async></script>`}
            </pre>
          </article>

          {/* Analytics: mint metric tiles, labelled as example data */}
          <article className="flex flex-col bg-mint p-6 md:col-span-3 md:p-8">
            <h3 className="text-2xl font-medium">See what&apos;s working.</h3>
            <p className="mt-2 max-w-[46ch] text-muted-foreground">
              Example only, not live customer data. Pro analytics can split accepts and rejects by country and device. There is no banner A/B test.
            </p>
            <dl className="mt-6 grid grid-cols-3 gap-px border border-rule bg-rule md:mt-auto">
              {STATS.map((s) => (
                <div key={s.label} className="bg-white p-4">
                  <dt className="font-mono text-[11px] font-medium uppercase text-muted-foreground">{s.label}</dt>
                  <dd className="mt-2 font-heading text-3xl font-[515] tracking-[-0.01em]">{s.value}</dd>
                </div>
              ))}
            </dl>
          </article>

          <article className="flex flex-col bg-white p-6 md:col-span-2 md:p-8">
            <h3 className="text-2xl font-medium">Right banner, right region.</h3>
            <p className="mt-2 text-muted-foreground">
              Pro only. You write the rule, for example Quebec, the EU, or California. The banner does not detect a statute on its own.
            </p>
            <ul className="mt-6 font-mono text-xs uppercase md:mt-auto">
              {['Quebec → Law 25, French', 'EU → GDPR opt-in', 'California → CCPA'].map((r) => (
                <li key={r} className="flex items-center gap-3 border-t border-rule py-2.5">
                  <span aria-hidden="true" className="text-registry">+</span>
                  {r}
                </li>
              ))}
            </ul>
          </article>

          <article className="flex flex-col bg-sky p-6 md:col-span-2 md:p-8">
            <h3 className="text-2xl font-medium">EN, FR, plus 14 languages.</h3>
            <p className="mt-2 text-black/75">
              English, French, and 14 more. The banner can follow the browser language. French text alone does not satisfy Law 25.
            </p>
            <ul className="mt-6 grid grid-cols-8 gap-px border border-navy/20 bg-navy/20 font-mono text-[11px] font-medium md:mt-auto" aria-label="Banner languages">
              {LANGS.map((l, i) => (
                <li key={l} className={`py-1.5 text-center ${i < 2 ? 'bg-navy text-white' : 'bg-sky'}`}>{l}</li>
              ))}
            </ul>
          </article>

          <article className="flex flex-col bg-white p-6 md:col-span-2 md:p-8">
            <h3 className="text-2xl font-medium">About 28 KB, loaded async.</h3>
            <p className="mt-2 text-muted-foreground">
              One script tag, so it does not block HTML parsing. Scripts you add stay gated by consent.
            </p>
            <p className="mt-6 flex items-baseline gap-1 font-heading text-[72px] font-[515] leading-none tracking-[-0.02em] md:mt-auto">
              28<span className="font-mono text-base font-medium uppercase text-muted-foreground">kb</span>
            </p>
          </article>
        </div>
      </div>
    </section>
  )
}
