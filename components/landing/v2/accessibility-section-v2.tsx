import Link from 'next/link'
import { ArrowRight, Check } from 'lucide-react'
import { A11yShowcase } from '@/components/accessibility/a11y-showcase'
import { SectionHead } from './section-head'

const POINTS = [
  'Bigger text, contrast and a dyslexia-friendly font',
  'Stop animations and read the page aloud',
  'Remembers each visitor’s settings on every page',
  'Included on every plan, with no second script',
]

export function AccessibilitySectionV2() {
  return (
    <section id="accessibility" className="bg-background py-10 lg:py-14">
      <div className="mx-auto max-w-[1200px] px-5 md:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
          <div>
            <SectionHead
              align="left"
              className="!mb-6 lg:!mb-6"
              title={<>An accessibility menu,<br />free with your banner.</>}
              lede="A free accessibility widget visitors open from a small button to adjust your site to suit them. You turn it on in the builder."
            />
            <ul className="space-y-3">
              {POINTS.map((t) => (
                <li key={t} className="flex items-start gap-3 text-[15px] leading-6 text-foreground">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
            <Link
              href="/features/accessibility-widget"
              className="mt-8 inline-flex items-center font-medium text-primary underline-offset-4 hover:underline"
            >
              See the free accessibility widget
              <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <A11yShowcase />
        </div>
      </div>
    </section>
  )
}
