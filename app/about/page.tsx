import { Metadata } from 'next'
import { Header } from '@/components/landing/header'
import { Footer } from '@/components/landing/footer'
import Link from 'next/link'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'
import { byPricing, NOW } from '@/lib/pricing-words'

export const metadata: Metadata = {
  title: 'About Cookie-Banner.ca — The Rebellious Cookie Banner Tool Built in Canada',
  description: `Discover why Cookie-Banner.ca was built. A ${byPricing('no-BS, unlimited, branded cookie', 'no-BS, branded cookie')} banner generator from a Canadian founder who believes compliance should empower creativity — not kill it.`,
  alternates: { canonical: 'https://www.cookie-banner.ca/about' },
  keywords: [
    'about cookie banner tool',
    'Canadian cookie consent',
    'GDPR PIPEDA compliance',
    'branded banners',
    'privacy law',
    'unlimited cookie banners',
    'custom branded',
    'no per-domain fees',
    'creative-first compliance',
  ],
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'About Cookie-Banner.ca — Built in Canada',
    description: `A ${byPricing('no-BS, unlimited, branded cookie', 'no-BS, branded cookie')} banner generator from a Canadian founder who believes compliance should empower creativity.`,
    type: 'website',
    locale: 'en_CA',
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container max-w-4xl py-16">
        <Link 
          href="/"
          className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>

        <div className="mb-12">
          <h1 className="mb-6 font-heading text-4xl font-bold leading-tight sm:text-5xl">
            About Cookie-Banner.ca
          </h1>
        </div>

        <div className="prose prose-gray max-w-none space-y-12 dark:prose-invert">
          
          <section>
            <h2 className="mb-6 text-3xl font-bold">Born From Frustration. Built For Freedom.</h2>
            
            <div className="space-y-4 text-lg leading-relaxed text-foreground/90">
              <p>We didn&apos;t set out to build a &quot;cookie banner tool.&quot;</p>
              <p className="font-semibold">We set out to fix something that annoyed us.</p>
              
              <p>Most cookie banners we found were:</p>
              
              <div className="my-6 rounded-lg border-l-4 border-primary bg-muted/30 p-6">
                <p className="text-xl font-semibold">
                  Ugly, clunky and overpriced.
                </p>
                <p className="mt-2">
                  They had tight limits, a lot of jargon, and looked out of place on modern websites.
                </p>
              </div>
              
              <p>I looked around and wondered:</p>
              <p className="text-2xl font-bold text-brand-red">&quot;Why are we settling for this?&quot;</p>
              <p>So I built the one I wanted.</p>
            </div>
          </section>

          <section className="rounded-xl bg-gradient-to-br from-muted/50 to-muted/30 p-8 md:p-10">
            <h2 className="mb-6 text-3xl font-bold">Who&apos;s Behind This?</h2>
            
            <div className="space-y-6">
              <div className="mx-auto max-w-md">
                <img 
                  src="/tyson-girlfriend-universal.webp" 
                  alt="Tyson Greenan with Emily Trenchard"
                  className="w-full rounded-lg shadow-lg"
                />
                <p className="mt-2 text-center text-sm text-muted-foreground italic">
                  Tyson Greenan with Emily Trenchard
                </p>
              </div>
              
              <div className="space-y-4 text-lg leading-relaxed">
                <p>Hi, I&apos;m Tyson Greenan, co-founder of Cookie-Banner.ca, along with Emily Trenchard.</p>
              
                <p>
                  We&apos;re Canadian builders. We don&apos;t like copying what already exists, 
                  so we look for what&apos;s missing and build that.
                </p>
                
                <p>
                  We don&apos;t do fake urgency, growth hacks or legal scare tactics.<br />
                  <span className="font-semibold">We care about clear wording, good design and giving you control.</span>
                </p>
                
                <div className="my-8 space-y-4 rounded-lg bg-background/80 p-6">
                  <p className="font-semibold text-foreground">These are the values we run on:</p>
                  
                  <div className="space-y-4">
                    <div className="flex items-start gap-4">
                      <div className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-teal/20 text-brand-teal">✓</div>
                      <div>
                        <p className="font-semibold">Control over fear</p>
                        <p className="text-muted-foreground">Privacy rules shouldn&apos;t box you in.</p>
                      </div>
                    </div>
                    
                    <div className="flex items-start gap-4">
                      <div className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-teal/20 text-brand-teal">✓</div>
                      <div>
                        <p className="font-semibold">Design matters too</p>
                        <p className="text-muted-foreground">Your site should still look and feel like you.</p>
                      </div>
                    </div>
                    
                    <div className="flex items-start gap-4">
                      <div className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-teal/20 text-brand-teal">✓</div>
                      <div>
                        <p className="font-semibold">Plain pricing</p>
                        <p className="text-muted-foreground">The price you see is the price you pay.</p>
                      </div>
                    </div>
                    
                    <div className="flex items-start gap-4">
                      <div className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-teal/20 text-brand-teal">✓</div>
                      <div>
                        <p className="font-semibold">Customers over downloads</p>
                        <p className="text-muted-foreground">I&apos;d rather have 1,000 customers who stick around than a big download count.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section>
            <h2 className="mb-6 text-3xl font-bold">What We Believe</h2>
            
            <div className="space-y-4 text-lg leading-relaxed">
              <p className="text-xl font-semibold">We think cookie banners can be better than most are.</p>
              
              <p>We believe cookie banners can be:</p>
              
              <div className="my-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border bg-card p-4">
                  <p className="flex items-center gap-2 font-semibold">
                    <span className="text-2xl">✅</span> Matched to your brand
                  </p>
                </div>
                <div className="rounded-lg border bg-card p-4">
                  <p className="flex items-center gap-2 font-semibold">
                    <span className="text-2xl">✅</span> Not priced per site
                  </p>
                </div>
                <div className="rounded-lg border bg-card p-4">
                  <p className="flex items-center gap-2 font-semibold">
                    <span className="text-2xl">✅</span> Written in plain words
                  </p>
                </div>
                <div className="rounded-lg border bg-card p-4">
                  <p className="flex items-center gap-2 font-semibold">
                    <span className="text-2xl">✅</span> Quick to install
                  </p>
                </div>
              </div>
              
              <p className="rounded-lg bg-brand-teal/10 p-6 font-semibold">
                Canada mode is a PIPEDA-style notice, with English and French. CASL is an anti-spam law, and this product does not send email.
              </p>
            </div>
          </section>

          <section className="rounded-xl border-2 border-brand-teal/20 bg-gradient-to-br from-brand-teal/5 to-brand-purple/5 p-8 md:p-10">
            <h2 className="mb-6 text-3xl font-bold">Why the Pricing Is Simple</h2>

            <div className="space-y-4 text-lg leading-relaxed">
              <p>Many tools charge $9-15 a month.</p>
              <p className="font-semibold">We do it differently.</p>

              <p>
                Start free, no credit card. The free plan is one banner. {byPricing('Pro is $99 once, or $99 per year. The one-time plan does not include features we ship later. Annual does, including consent logs.', `Paid plans are billed once a year, from ${NOW.starterUsd}. Pro is ${NOW.pro} and includes consent logs and the features we ship later.`)}
              </p>

              <p className="text-xl font-semibold">Why?</p>

              <p className="text-xl">Because we want you to trust us, not feel stuck with us.</p>

              <p>
                If the product is good, we don&apos;t need pricing tricks.<br />
                You stay because it fits, not because you&apos;re locked in.
              </p>
            </div>
          </section>

          <section>
            <h2 className="mb-6 text-3xl font-bold">The Vision Moving Forward</h2>
            
            <div className="space-y-4 text-lg leading-relaxed">
              <p className="text-xl font-semibold">Cookie-Banner.ca is where we&apos;re starting.</p>
              
              <p>
                We want to build more tools that help brands look like themselves and still respect their visitors&apos; privacy.
              </p>
              
              <div className="my-6 rounded-lg border bg-muted/30 p-6">
                <p className="mb-4 font-semibold">Coming next:</p>
                <ul className="space-y-2">
                  <li className="flex items-start gap-2">
                    <span className="mt-1 text-brand-teal">→</span>
                    <span><strong>Brand-sync AI</strong> (so banners really match your site)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-1 text-brand-teal">→</span>
                    <span><strong>Language detection & accessibility enhancements</strong></span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-1 text-brand-teal">→</span>
                    <span><strong>Multi-site management</strong> with no per-domain fees</span>
                  </li>
                </ul>
              </div>
              
              <p className="font-semibold">After that?</p>
              
              <p className="text-xl">
                We&apos;ll keep doing what we started with:
              </p>
              
              <div className="my-6 rounded-lg bg-brand-teal/10 p-6 text-center">
                <p className="text-xl font-bold">
                  Build what we wish existed.<br />
                  Say plainly what it does.<br />
                  Keep improving it.
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-xl bg-foreground p-8 text-background md:p-10">
            <h2 className="mb-6 text-3xl font-bold">If You&apos;re Still Reading, This Is Probably for You.</h2>
            
            <div className="space-y-4 text-lg leading-relaxed">
              <p>You care about quality and about having control. You don&apos;t like being told &quot;just do it this way.&quot;</p>
              
              <p>
                You&apos;re not trying to game anything. You&apos;re trying to build something real and do it right.
              </p>
              
              <p className="text-xl font-bold">We built Cookie-Banner.ca for people like you.</p>
              
              <div className="my-8 space-y-2">
                <p className="text-lg">If that sounds like you:</p>
                <p className="text-xl font-semibold">
                  Build your banner.<br />
                  Keep your brand.<br />
                  Paste one line.
                </p>
              </div>
            </div>
          </section>

          <section className="text-center">
            <div className="inline-block rounded-xl border-2 border-brand-teal bg-brand-teal/5 p-8">
              <p className="mb-4 text-xl font-bold">
                Start free. {byPricing('Pro is $99 one-time or $99 a year.', `Paid plans start at ${NOW.starter}.`)}
              </p>
              <Button asChild size="lg" className="text-base bg-brand-red hover:bg-brand-red/90 text-white">
                <Link href="/builder">
                  Build my banner
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Link>
              </Button>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}