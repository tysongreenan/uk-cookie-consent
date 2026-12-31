import { Check, X } from 'lucide-react'
import { SectionHead } from './section-head'
import { byPricing, NOW } from '@/lib/pricing-words'
import { BANNER_KB } from '@/lib/banner-size'

type Cell =
  | { kind: 'check'; text: string }
  | { kind: 'x'; text: string }
  | { kind: 'text'; text: string }
  | { kind: 'price'; text: string }

const ROWS: { label: string; cells: [Cell, Cell, Cell, Cell] }[] = [
  {
    label: 'Free plan',
    cells: [
      { kind: 'check', text: 'Yes' },
      { kind: 'check', text: 'Yes' },
      { kind: 'x', text: 'No' },
      { kind: 'check', text: 'Yes' },
    ],
  },
  {
    label: 'No name on banner',
    cells: [
      { kind: 'check', text: byPricing('$99 once', NOW.starter) },
      { kind: 'text', text: 'Paid' },
      { kind: 'text', text: 'Enterprise' },
      { kind: 'text', text: 'Paid' },
    ],
  },
  {
    label: 'No account needed',
    cells: [
      { kind: 'check', text: 'Yes' },
      { kind: 'x', text: 'No' },
      { kind: 'x', text: 'Sales call' },
      { kind: 'x', text: 'No' },
    ],
  },
  {
    label: 'Price',
    cells: [
      { kind: 'price', text: byPricing('$99 once', `From ${NOW.starter}`) },
      { kind: 'price', text: '$11/mo per site' },
      { kind: 'price', text: '$30+/mo' },
      { kind: 'price', text: '$10/mo per site' },
    ],
  },
  {
    label: '5 years, 1 site',
    cells: [
      { kind: 'price', text: byPricing('$99', `From ${NOW.starterFor(5)}`) },
      { kind: 'price', text: '$660' },
      { kind: 'price', text: '$1,800+' },
      { kind: 'price', text: '$600' },
    ],
  },
  {
    label: 'Extra sites',
    cells: [
      { kind: 'check', text: 'Included' },
      { kind: 'x', text: 'Extra' },
      { kind: 'x', text: 'Extra' },
      { kind: 'x', text: 'Extra' },
    ],
  },
  {
    label: 'Install time',
    cells: [
      { kind: 'check', text: '5 min' },
      { kind: 'text', text: '30 min' },
      { kind: 'text', text: 'Days' },
      { kind: 'text', text: '20 min' },
    ],
  },
]

const DIFFERENT_LEFT = [
  ['PIPEDA and Law 25.', 'Copy and opt-in controls.'],
  ['English and French.', 'Plus 14 languages.'],
  ['WordPress, Shopify, and more.', 'Webflow, Squarespace, Wix.'],
] as const

const DIFFERENT_RIGHT = [
  [`About ${BANNER_KB} KB gzipped.`, 'One async script tag.'],
  ['Email support.', byPricing('Free and Pro.', 'On paid plans.')],
  ['Consent logs.', byPricing('Pro Annual.', 'Pro and Business.')],
] as const

export function ComparisonSection() {
  return (
    <section id="compare" className="bg-background py-20 lg:py-24">
      <div className="mx-auto max-w-[1200px] px-5 md:px-8">
        <SectionHead
          title={byPricing(<>$99 once.<br />They bill every month.</>, <>From {NOW.starter}.<br />They charge per website.</>)}
          lede={byPricing('They charge every month, per website. We charge $99 once.', 'We charge by how often your banner is shown, not by how many sites you have.')}
        />

        <div className="overflow-x-auto rounded-2xl border border-border bg-background">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <caption className="sr-only">Pricing and features compared with Cookiebot, OneTrust and CookieYes</caption>
            <thead>
              <tr className="bg-muted/60">
                <th scope="col" className="px-5 py-4"><span className="sr-only">Feature</span></th>
                <th scope="col" className="px-5 py-4 text-sm font-semibold text-primary">
                  <span className="inline-flex items-center gap-2">
                    cookie-banner.ca
                    <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">Us</span>
                  </span>
                </th>
                <th scope="col" className="px-5 py-4 text-sm font-medium text-muted-foreground">Cookiebot</th>
                <th scope="col" className="px-5 py-4 text-sm font-medium text-muted-foreground">OneTrust</th>
                <th scope="col" className="px-5 py-4 text-sm font-medium text-muted-foreground">CookieYes</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.label} className="border-t border-border">
                  <th scope="row" className="px-5 py-4 text-[14.5px] font-medium text-foreground">{row.label}</th>
                  {row.cells.map((cell, i) => (
                    <td
                      key={i}
                      className={`px-5 py-4 text-[14.5px] ${
                        i === 0 ? 'bg-primary/5 font-semibold text-primary' : 'text-muted-foreground'
                      }`}
                    >
                      {renderCell(cell, i === 0)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          Prices from April 2026. Check their sites.
        </p>

        <div className="mt-10 rounded-3xl wash-pastel p-6 sm:p-10 lg:p-12">
          <h3 className="text-2xl font-medium tracking-[-0.015em] text-foreground">Also</h3>
          <div className="mt-6 grid grid-cols-1 gap-x-10 gap-y-4 lg:grid-cols-2">
            {[DIFFERENT_LEFT, DIFFERENT_RIGHT].map((list, n) => (
              <ul key={n} className="flex flex-col gap-4">
                {list.map(([head, rest]) => (
                  <li key={head} className="flex items-start gap-3 text-[15px] leading-relaxed text-muted-foreground">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                    </span>
                    <span>
                      <strong className="font-semibold text-foreground">{head}</strong> {rest}
                    </span>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function renderCell(cell: Cell, isUs: boolean) {
  if (cell.kind === 'check') {
    return (
      <span className="inline-flex items-center gap-1.5">
        <Check className={`h-4 w-4 ${isUs ? 'text-primary' : 'text-emerald-700'}`} strokeWidth={2.5} aria-hidden="true" />
        {cell.text}
      </span>
    )
  }
  if (cell.kind === 'x') {
    return (
      <span className="inline-flex items-center gap-1.5">
        <X className="h-4 w-4 text-muted-foreground/70" strokeWidth={2} aria-hidden="true" />
        {cell.text}
      </span>
    )
  }
  if (cell.kind === 'price') {
    return <span className="tabular-nums">{cell.text}</span>
  }
  return <span>{cell.text}</span>
}
