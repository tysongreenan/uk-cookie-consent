'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { StructuredData } from '@/components/seo/structured-data'
import { byPricing, FULL_PRO, NOW } from '@/lib/pricing-words'
import { BANNER_KB } from '@/lib/banner-size'

const FAQ_DATA = [
  {
    question: 'Do I need a cookie banner in Canada?',
    answer:
      'If cookies or similar tools collect personal information, PIPEDA expects meaningful consent, and Quebec Law 25 expects express consent before non-essential tracking. CASL is Canada’s anti-spam law. It does not require a cookie banner, and this product does not send email or make a site CASL-compliant.',
  },
  {
    question: 'Is this tool compliant with GDPR?',
    answer:
      'The banner can show equal accept and reject buttons, keep scripts you add turned off until someone opts in, and remember that choice. That is the pattern GDPR sites usually need for cookies. It does not audit your vendors, sign a DPA, or make the rest of the site compliant.',
  },
  {
    question: "Will it match my site's design?",
    answer:
      'Yes. You control colours, fonts, placement, button styles and corner radius. The builder shows the real banner as you change it.',
  },
  {
    question: 'How do I install the cookie banner?',
    answer:
      "Copy the script tag from the builder and paste it into your site's <head>. It works on WordPress, Shopify, Squarespace, custom HTML and most other platforms.",
  },
  {
    question: byPricing("What's the difference between Pro One-Time and Pro Annual?", "What's the difference between the paid plans?"),
    answer:
      byPricing('One-time Pro keeps the Pro features shipping today, plus security patches. It does not include later features. Annual includes consent logs, privacy-policy version history, and features we ship after you subscribe. Neither plan is a Google-certified CMP.', `Starter is ${NOW.starter}: 1 banner, no “Powered by” link, accept and decline totals and ${NOW.starterViews}. Pro is ${NOW.pro}: unlimited banners, location rules, consent logs and ${NOW.proViews}. Business is Pro for busier sites, and lets you download your consent records. ${NOW.yearTotal} No plan is a Google-certified CMP.`),
  },
  {
    question: 'Does it support Quebec Law 25 (bilingual)?',
    answer:
      'You can write the banner in English and French, and the visitor’s browser language can pick among 16 languages. Quebec geo-targeting, which forces a stricter opt-in for visitors in Quebec, is a Pro feature. French text and a reject button do not, by themselves, satisfy Law 25.',
  },
  {
    question: 'What about PIPEDA, CASL, GDPR, and CCPA?',
    answer:
      'The builder has modes for Canada, the EU, and California, plus a custom mode. Those modes change the default copy and whether the banner waits for opt-in. CASL is not a mode. Google Consent Mode v2 can start denied until the visitor chooses. We are not a Google-certified CMP.',
  },
  {
    question: 'Will it slow down my site?',
    answer:
      `The install is one async script tag, so it does not block HTML parsing. A standard banner is about ${BANNER_KB} KB gzipped. In opt-in modes, scripts you add as analytics or marketing stay off until the visitor opts in. That is not a promise that Core Web Vitals stay the same.`,
  },
  {
    question: 'Can I manage my tracking scripts through the banner?',
    answer:
      'Yes. You can add tracking scripts such as Google Analytics or the Meta Pixel in the builder. Scripts you add there stay off until the visitor opts in.',
  },
  {
    question: 'Does the tool block non-essential cookies until consent is given?',
    answer:
      'Scripts you add in the builder stay off until the visitor opts in to that category. The banner cannot see or block cookies set by other code you did not add.',
  },
  {
    question: 'Does the tool provide audit / records of consent?',
    answer:
      `Consent logs and data-access exports are on ${FULL_PRO}. ${byPricing('The free plan and the one-time Pro plan do not include that archive.', 'Free and Starter do not include that archive.')}`,
  },
  {
    question: 'Does it integrate with Google Tag Manager?',
    answer:
      'There is a Google Tag Manager template, and Consent Mode can start denied. Tags you already installed without a consent check still fire. The banner does not edit an existing container for you.',
  },
  {
    question: 'Can I use it on multiple websites?',
    answer:
      `The free plan includes one banner, and you can paste that snippet on the sites you run. ${byPricing('Pro removes the one-banner limit and does not charge per domain.', 'Pro removes the one-banner limit. No plan charges per domain; views from all your sites count together.')}`,
  },
  {
    question: 'Do you offer support?',
    answer:
      byPricing('Yes. We offer support on all plans, including free. Email support@cookie-banner.ca.', 'Yes. Email support comes with every paid plan, and everyone can use the help pages. The address is support@cookie-banner.ca.'),
  },
  {
    question: 'How long does it take to set up?',
    answer:
      'About 5 minutes. Pick a template, change the colours and copy, then paste the snippet into your site. You don’t need to know how to code.',
  },
]

export function FaqV2() {
  const [openIdx, setOpenIdx] = useState(0)

  return (
    <section id="faq" className="bg-background py-20 lg:py-28">
      <StructuredData type="faq" data={FAQ_DATA} />
      <div className="mx-auto max-w-[1200px] px-5 md:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[360px_1fr] lg:gap-16">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <h2 className="text-4xl font-medium leading-[1.06] tracking-[-0.015em] text-foreground sm:text-5xl">
              Frequently
              <br />
              asked.
            </h2>
            <p className="mt-4 max-w-[300px] text-[15.5px] leading-relaxed text-muted-foreground">
              Don't see yours? Email{' '}
              <Link
                href="mailto:hi@cookie-banner.ca"
                className="text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary"
              >
                hi@cookie-banner.ca
              </Link>
              . We read every note. We do not promise a same-day reply.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            {FAQ_DATA.map((item, i) => {
              const open = openIdx === i
              return (
                <article
                  key={item.question}
                  className={`overflow-hidden rounded-2xl border border-border transition-colors ${open ? 'bg-muted/60' : 'bg-background'}`}
                >
                  <h3 className="text-lg">
                    <button
                      type="button"
                      onClick={() => setOpenIdx(open ? -1 : i)}
                      aria-expanded={open}
                      aria-controls={`faq-panel-${i}`}
                      id={`faq-btn-${i}`}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-medium text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                    >
                      {item.question}
                      <Plus
                        aria-hidden="true"
                        className={`h-5 w-5 flex-none transition-transform ${
                          open ? 'rotate-45 text-primary' : 'text-muted-foreground'
                        }`}
                        strokeWidth={1.75}
                      />
                    </button>
                  </h3>
                  {open ? (
                    <div
                      id={`faq-panel-${i}`}
                      role="region"
                      aria-labelledby={`faq-btn-${i}`}
                      className="max-w-[70ch] px-5 pb-5 pr-10 text-[15.5px] leading-relaxed text-muted-foreground"
                    >
                      {item.answer}
                    </div>
                  ) : null}
                </article>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
