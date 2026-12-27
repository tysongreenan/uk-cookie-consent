'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Pill } from '@/components/integrations/pill'
import { BrandTile, type BrandKey } from '@/components/integrations/brand-logos'
import { InnerHero } from '@/components/integrations/inner-hero'
import { IntegrationFinalCta } from '@/components/integrations/final-cta'
import {
  Globe,
  Code,
  ShoppingCart,
  Layout,
  Blocks,
  Palette,
  Tag,
  ArrowRight,
  Zap,
  Shield,
  Clock,
  Copy,
  CheckCircle2,
  Circle,
  Sparkles,
} from 'lucide-react'
import { Header } from '@/components/landing/header'
import { Footer } from '@/components/landing/footer'

const BRAND_BY_SLUG: Record<string, BrandKey> = {
  wordpress: 'wordpress',
  shopify: 'shopify',
  squarespace: 'squarespace',
  wix: 'wix',
  brizy: 'brizy',
  ai: 'claude',
  react: 'react',
  'google-tag-manager': 'googletagmanager',
}

const websiteBuilders = [
  {
    slug: 'wordpress',
    name: 'WordPress',
    description: 'Paste a single snippet into your theme header. No plugins needed.',
    badge: 'Most popular',
    difficulty: 'Easy',
    time: '2 min',
  },
  {
    slug: 'shopify',
    name: 'Shopify',
    description: 'Add via the theme editor. Works with all Shopify themes.',
    badge: null,
    difficulty: 'Easy',
    time: '3 min',
  },
  {
    slug: 'squarespace',
    name: 'Squarespace',
    description: 'Use the built-in Code Injection feature. No developer needed.',
    badge: null,
    difficulty: 'Easy',
    time: '2 min',
  },
  {
    slug: 'wix',
    name: 'Wix',
    description: 'Embed via the Velo custom code editor or HTML embed block.',
    badge: null,
    difficulty: 'Easy',
    time: '5 min',
  },
  {
    slug: 'brizy',
    name: 'Brizy',
    description: 'Add cookie consent to your Brizy-powered WordPress site. Works with the page builder.',
    badge: 'WordPress',
    difficulty: 'Easy',
    time: '3 min',
  },
]

const developerTools = [
  {
    slug: 'ai',
    name: 'Set up with AI',
    description: 'Connect Cursor, Claude Code, or Windsurf. The agent creates the banner, attaches scripts, and pastes the snippet.',
    badge: 'New',
    difficulty: 'Easy',
    time: '2 min',
  },
  {
    slug: 'react',
    name: 'React & Next.js',
    description: 'Add a script tag to your app. Works with App Router, Vite, and CRA.',
    badge: 'For developers',
    difficulty: 'Easy',
    time: '2 min',
  },
  {
    slug: 'google-tag-manager',
    name: 'Google Tag Manager',
    description: 'Deploy via GTM with Consent Mode V2. Fire tags based on consent.',
    badge: null,
    difficulty: 'Moderate',
    time: '5 min',
  },
]

const steps = [
  {
    number: '01',
    title: 'Build Your Banner',
    description: 'Use the visual builder to customize colors, layout, and copy to match your brand.',
    icon: Palette,
  },
  {
    number: '02',
    title: 'Copy the Script',
    description: 'Get a single script tag. No dependencies, no npm packages, no build steps.',
    icon: Copy,
  },
  {
    number: '03',
    title: 'Paste & Go Live',
    description: 'Add it to your site using the guide for your platform. You are live in minutes.',
    icon: CheckCircle2,
  },
]

function PlatformCard({ integration }: { integration: (typeof websiteBuilders)[0] }) {
  return (
    <Link
      href={`/integrations/${integration.slug}`}
      className="group flex h-full flex-col rounded-lg border border-border bg-card p-6 shadow-sm transition-[box-shadow,transform] duration-150 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:active:scale-[0.99]"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <BrandTile brand={BRAND_BY_SLUG[integration.slug]} size="md" />
          <h3 className="text-lg font-medium text-foreground">{integration.name}</h3>
        </div>
        {integration.badge && <Pill className="shrink-0">{integration.badge}</Pill>}
      </div>
      <p className="mb-5 flex-1 text-sm leading-relaxed text-muted-foreground">{integration.description}</p>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3 w-3" />
            {integration.time}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Zap className="h-3 w-3" />
            {integration.difficulty}
          </span>
        </div>
        <span className="inline-flex items-center text-sm font-medium text-primary [@media(hover:hover)]:opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
          View Guide <ArrowRight className="ml-1 h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  )
}

export default function IntegrationsPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        <InnerHero
          eyebrow="Works on every platform"
          title="Add Cookie Consent to Any Website"
          sub="One script tag. Works on WordPress, Shopify, React, and more. Follow a step-by-step guide for your platform."
          primary={{ label: 'Build Your Banner Free', href: '/builder', icon: <ArrowRight className="ml-2 h-4 w-4" /> }}
          secondary={{ label: 'Set up with AI', href: '/integrations/ai', icon: <Sparkles className="ml-2 h-4 w-4" /> }}
        />

        <section className="bg-background py-20 md:py-28">
          <div className="mx-auto max-w-6xl px-5 md:px-8">
            <div className="mb-12 text-center">
              <h2 className="mb-3 text-3xl font-medium text-foreground md:text-4xl">Three Steps to Go Live</h2>
              <p className="mx-auto max-w-xl text-muted-foreground">The same process works for every platform.</p>
            </div>
            <ol className="grid gap-4 md:grid-cols-3">
              {steps.map((step, i) => {
                const StepIcon = step.icon
                return (
                  <li key={step.number} className="rounded-lg border border-border bg-card p-6 shadow-sm">
                    <div className="mb-4 flex items-center gap-3">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <StepIcon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="text-sm font-medium text-muted-foreground">Step {i + 1}</span>
                    </div>
                    <h3 className="mb-2 text-lg font-medium text-foreground">{step.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{step.description}</p>
                  </li>
                )
              })}
            </ol>
          </div>
        </section>

        <section id="platforms" className="border-t border-border bg-muted/30 py-20 md:py-28">
          <div className="mx-auto max-w-6xl px-5 md:px-8">
            <div className="mb-8">
              <div className="mb-2 flex flex-wrap items-center gap-3">
                <h2 className="text-3xl font-medium text-foreground md:text-4xl">Website Builders</h2>
                <Pill>Copy &amp; paste</Pill>
              </div>
              <p className="max-w-2xl text-muted-foreground">
                No coding required. Paste a script tag using your platform&apos;s built-in code editor.
              </p>
            </div>
            <div className="mb-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {websiteBuilders.map((integration) => (
                <PlatformCard key={integration.slug} integration={integration} />
              ))}
            </div>

            <div className="mb-8">
              <div className="mb-2 flex flex-wrap items-center gap-3">
                <h2 className="text-3xl font-medium text-foreground md:text-4xl">Developer Tools</h2>
                <Pill>Script tag</Pill>
              </div>
              <p className="max-w-2xl text-muted-foreground">
                Add a script tag to your app or deploy through Google Tag Manager with Consent Mode V2.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {developerTools.map((integration) => (
                <PlatformCard key={integration.slug} integration={integration} />
              ))}
            </div>
          </div>
        </section>

        <section className="bg-background py-20 md:py-28">
          <div className="mx-auto grid max-w-6xl gap-4 px-5 sm:grid-cols-3 md:px-8">
            {[
              { icon: Clock, title: 'Quick Setup', desc: 'Copy and paste a single script tag' },
              { icon: Shield, title: 'GDPR, CCPA & PIPEDA', desc: 'Consent choices for major privacy laws' },
              { icon: Zap, title: 'About 28 KB gzipped', desc: 'No impact on page load speed' },
            ].map((item) => {
              const ItemIcon = item.icon
              return (
                <div key={item.title} className="wash-pastel rounded-lg border border-border p-6">
                  <span className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <ItemIcon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <p className="font-medium text-foreground">{item.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{item.desc}</p>
                </div>
              )
            })}
          </div>
        </section>

        <IntegrationFinalCta
          note="Same script works everywhere"
          title="Ready to Add Consent Choices?"
          body="Create your cookie banner in the visual builder, then follow the guide for your platform to go live."
          primary={{ label: 'Build Your Cookie Banner', href: '/builder', icon: <ArrowRight className="ml-2 h-5 w-5" /> }}
        />
      </main>
      <Footer />
    </div>
  )
}
