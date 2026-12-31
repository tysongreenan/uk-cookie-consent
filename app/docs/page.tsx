'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { CodeBlock } from '@/components/ui/code-block'
import {
  Play,
  Code,
  Settings,
  Shield,
  Zap,
  ArrowRight,
  ExternalLink,
  Check,
} from 'lucide-react'
import { byPricing } from '@/lib/pricing-words'


const steps = [
  {
    id: 1,
    title: 'Create Your First Banner',
    description: 'Set up your cookie consent banner with our intuitive builder',
    icon: Settings,
    content: [
      'Sign up for a free account',
      'Click "Create New Banner" in your dashboard',
      'Choose your banner position (top, bottom, or floating)',
      'Select a theme (light, dark, or custom colors)',
      'Customize your banner text and button labels'
    ]
  },
  {
    id: 2,
    title: 'Add Tracking Scripts',
    description: 'Configure which cookies and tracking scripts to manage',
    icon: Code,
    content: [
      'Navigate to the "Scripts" tab in the banner builder',
      'Add your Google Analytics, Facebook Pixel, or other tracking codes',
      'Categorize scripts as Strictly Necessary, Functionality, Performance, or Advertising',
      'Configure script loading behavior and consent requirements'
    ]
  },
  {
    id: 3,
    title: 'Integrate Into Your Website',
    description: 'Add the generated code to your website',
    icon: Zap,
    content: [
      'Copy the generated HTML/JavaScript code from your dashboard',
      'Paste it into your website\'s `<body>` section (before closing `</body>` tag)',
      'Test the banner on your live website',
      'Verify that scripts load only after user consent'
    ]
  },
  {
    id: 4,
    title: byPricing('Ensure Compliance', 'Check Your Banner'),
    description: byPricing('Make sure your banner meets GDPR and PIPEDA requirements', 'See what your visitors see before you rely on it'),
    icon: Shield,
    content: [
      'Review your privacy policy and cookie policy',
      'Ensure users can easily access cookie preferences',
      'Test the banner on different devices and browsers',
      'Monitor consent rates and user interactions'
    ]
  }
]

const codeExample = `<!-- Add this code to your website's <body> section (before closing </body> tag) -->
<script>
(function() {
  // Cookie Banner Configuration
  const bannerConfig = {
    title: "We use cookies",
    message: "This website uses cookies to enhance your browsing experience.",
    acceptButton: "Accept All",
    preferencesButton: "Cookie Settings",
    position: "bottom",
    theme: "dark"
  };
  
  // Cookie Banner Implementation
  // ... (full implementation code)
})();
</script>`

const tocItems = [
  { id: 'quick-start', label: 'Quick Start Guide' },
  { id: 'step-1', label: 'Create Your First Banner', nested: true },
  { id: 'step-2', label: 'Add Tracking Scripts', nested: true },
  { id: 'step-3', label: 'Integrate Into Your Website', nested: true },
  { id: 'step-4', label: byPricing('Ensure Compliance', 'Check Your Banner'), nested: true },
  { id: 'integration-example', label: 'Integration Example' },
  { id: 'resources', label: 'Additional Resources' },
]

/** Highlights the heading nearest the top of the viewport. */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0])
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el)
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '-96px 0px -65% 0px' },
    )
    els.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [ids])
  return active
}

const tocIds = tocItems.map((t) => t.id)

export default function DocsPage() {
  const active = useActiveSection(tocIds)

  return (
    <div className="min-h-screen bg-background">
      {/* Hero: small inner-page version */}
      <section className="bg-[linear-gradient(180deg,#e3f2f4_0%,#ffffff_100%)] pb-12 pt-14 dark:bg-[linear-gradient(180deg,#0f2a31_0%,hsl(var(--background))_100%)] md:pb-16 md:pt-20">
        <div className="mx-auto flex max-w-6xl flex-col items-center px-5 text-center md:px-8">
          <span className="mb-4 inline-flex rounded-full border border-border bg-background/70 px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            Documentation
          </span>
          <h1 className="max-w-[22ch] text-balance text-3xl font-medium leading-[1.1] text-foreground sm:text-4xl md:text-5xl">
            Get Started with Cookie Consent Banners
          </h1>
          <p className="mt-4 max-w-2xl text-pretty text-base text-muted-foreground sm:text-lg">
            Learn how to create, customize, and integrate GDPR cookie consent banners in just a few simple steps.
          </p>
          <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row">
            <Button size="lg" asChild>
              <Link href="/dashboard/builder">
                <Play className="mr-2 h-4 w-4" aria-hidden="true" />
                Start Building
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href="#quick-start">
                <ArrowRight className="mr-2 h-4 w-4" aria-hidden="true" />
                Quick Start Guide
              </Link>
            </Button>
          </div>
          <p className="mt-5 text-sm text-muted-foreground">
            <Link
              href="/docs.md"
              className="rounded-sm underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Read as markdown
            </Link>
          </p>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-x-14 px-5 py-12 md:px-8 md:py-16 lg:grid-cols-[minmax(0,1fr)_14rem]">
        {/* Content: capped at a readable measure */}
        <div className="min-w-0 max-w-[70ch] space-y-16 md:space-y-20">
          <section id="quick-start" className="scroll-mt-24">
            <h2 className="text-2xl font-medium md:text-3xl">Quick Start Guide</h2>
            <p className="mt-3 text-base leading-7 text-muted-foreground">
              Follow these simple steps to create your first cookie consent banner
            </p>

            <ol className="mt-8 space-y-5">
              {steps.map((step) => (
                <li key={step.id} id={`step-${step.id}`} className="scroll-mt-24 rounded-lg border border-border bg-card p-5 shadow-sm md:p-6">
                  <div className="flex items-start gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <step.icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-muted-foreground">Step {step.id}</p>
                      <h3 className="mt-0.5 text-xl font-medium leading-snug">{step.title}</h3>
                      <p className="mt-1 text-base leading-7 text-muted-foreground">{step.description}</p>
                      <ul className="mt-4 space-y-2.5">
                        {step.content.map((item, itemIndex) => (
                          <li key={itemIndex} className="flex items-start gap-2.5 text-[0.9375rem] leading-6 text-foreground/80">
                            <Check className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section id="integration-example" className="scroll-mt-24">
            <h2 className="text-2xl font-medium md:text-3xl">Integration Example</h2>
            <p className="mt-3 text-base leading-7 text-muted-foreground">
              Here&apos;s how to add your cookie banner to your website
            </p>
            <h3 className="mt-8 flex items-center gap-2 text-xl font-medium">
              <Code className="h-5 w-5 text-primary" aria-hidden="true" />
              HTML Integration
            </h3>
            <p className="mt-1 text-base leading-7 text-muted-foreground">
              Copy and paste this code into your website&apos;s body section (before closing &lt;/body&gt; tag)
            </p>
            <div className="mt-4 max-w-full">
              <CodeBlock language="html" windowChrome showLineNumbers={false}>
                {codeExample}
              </CodeBlock>
            </div>
          </section>

          <section id="resources" className="scroll-mt-24">
            <h2 className="text-2xl font-medium md:text-3xl">Additional Resources</h2>
            <p className="mt-3 text-base leading-7 text-muted-foreground">
              Learn more about cookie consent and compliance
            </p>

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                { icon: Shield, title: 'Compliance Guide', text: 'Understand GDPR, PIPEDA, and other privacy regulations', href: '/blog/gdpr-cookie-consent-requirements', cta: 'Read Guide' },
                { icon: Settings, title: 'Advanced Configuration', text: 'Learn about advanced banner customization options', href: '/support', cta: 'Get Support' },
              ].map((r) => (
                <div key={r.title} className="flex flex-col rounded-lg border border-border bg-card p-5 shadow-sm transition-shadow duration-150 hover:shadow-md">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <r.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-lg font-medium">{r.title}</h3>
                  <p className="mt-1 flex-1 text-sm leading-6 text-muted-foreground">{r.text}</p>
                  <Button variant="outline" className="mt-5 w-full" asChild>
                    <Link href={r.href}>
                      {r.cta}
                      <ExternalLink className="ml-2 h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-3xl bg-[#0f2a31] p-8 text-center text-white md:p-12">
            <h2 className="text-2xl font-medium text-white md:text-3xl">Ready to get started?</h2>
            <p className="mt-3 text-base text-[#8fd6e0] md:text-lg">
              Create your first cookie consent banner in minutes
            </p>
            <Button size="lg" className="mt-7" asChild>
              <Link href="/dashboard/builder">
                <Play className="mr-2 h-4 w-4" aria-hidden="true" />
                Create your banner
              </Link>
            </Button>
          </section>
        </div>

        {/* Sticky table of contents (desktop) */}
        <aside className="hidden lg:block">
          <nav aria-label="On this page" className="sticky top-24">
            <p className="mb-3 text-sm font-medium text-foreground">On this page</p>
            <ul className="space-y-0.5 border-l border-border">
              {tocItems.map((item) => {
                const isActive = active === item.id
                return (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      aria-current={isActive ? 'location' : undefined}
                      className={`-ml-px block rounded-r-sm border-l py-1.5 pr-2 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                        item.nested ? 'pl-7' : 'pl-4'
                      } ${
                        isActive
                          ? 'border-primary font-medium text-primary'
                          : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'
                      }`}
                    >
                      {item.label}
                    </a>
                  </li>
                )
              })}
            </ul>
          </nav>
        </aside>
      </div>
    </div>
  )
}
