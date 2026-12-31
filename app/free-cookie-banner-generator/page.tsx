import { Metadata } from 'next'
import Link from 'next/link'
import { Header } from '@/components/landing/header'
import { Footer } from '@/components/landing/footer'
import { HeroSection } from '@/components/blocks/hero-section'
import { FinalCTA } from '@/components/landing/final-cta'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  CheckCircle,
  ArrowRight,
} from 'lucide-react'
import { StructuredData } from '@/components/seo/structured-data'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'
import { byPricing, NOW } from '@/lib/pricing-words'
import { BANNER_KB } from '@/lib/banner-size'

export const metadata: Metadata = {
  // Intent: tool / “how do I generate” long-tail (distinct from home + alternative page)
  title: 'Generate a Free Cookie Banner — No Signup Card Required (2027)',
  description:
    `Step-by-step free cookie banner generator for GDPR, CCPA, PIPEDA & Law 25. No credit card. Free plan: 1 banner. ${byPricing('Pro: unlimited for $99 one-time.', `Paid plans from ${NOW.starter}.`)} WordPress, Shopify & any site.`,
  keywords: [
    'free cookie banner generator',
    'cookie banner generator free',
    'free cookie consent banner generator',
    'generate free cookie banner',
    'free cookie consent generator',
    'free cookie banner for website',
    'free gdpr cookie banner',
    'cookie consent banner generator free',
  ],
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Generate a Free Cookie Banner — No Credit Card (2027)',
    description:
      byPricing('Create your free compliant cookie banner step by step. Free plan: 1 banner. Pro: unlimited.', 'Create your free cookie banner step by step. Free plan: 1 banner. Pro: unlimited.'),
    type: 'website',
  },
  alternates: {
    canonical: 'https://www.cookie-banner.ca/free-cookie-banner-generator',
  },
}

const faqItems = [
  {
    question: "Is the free cookie banner generator really free?",
    answer: `Yes. The free plan has no trial and no expiry date, and it doesn't ask for a credit card. If you need more later, ${byPricing('Pro is $99 one-time or $99 a year.', `paid plans start at ${NOW.starter}.`)}`
  },
  {
    question: "What's the catch?",
    answer: `${byPricing("There isn't one. Free accounts", 'There are two limits. Free accounts')} get the banner builder, regional consent modes, French and English text, and holding back scripts you add in the builder until the visitor opts in. ${byPricing('The limit is one banner per free account. Pro removes that limit and adds analytics and team features.', `A free account has one banner and ${NOW.freeViews}. Go over, and the banner stops after ${NOW.graceDays} days until next month, unless you add views or move to a paid plan.`)}`
  },
  {
    question: "Do I need a credit card to sign up?",
    answer: "No. You can sign up and build your banner without entering any payment details."
  },
  {
    question: "What compliance laws does the free cookie banner cover?",
    answer: "The builder has modes for Canada (PIPEDA), the EU (GDPR) and California (CCPA), plus a custom mode. Each mode sets the default wording and whether the banner waits for opt-in. Quebec Law 25 settings are a Pro geo rule. The banner doesn't make a site compliant by itself."
  },
  {
    question: "Can I use the free cookie banner on multiple websites?",
    answer: "The free plan includes one banner. If you run more than one site and need a different banner for each, Pro removes the one-banner limit."
  },
  {
    question: "What's included in the Pro plan?",
    answer: `${byPricing('Pro costs $99 one-time or $99 a year. It removes', `Pro costs ${NOW.pro}, with ${NOW.proViews}, given as one total for the year. It removes`)} the one-banner limit and adds the analytics dashboard, team collaboration, branding removal and priority support. ${byPricing("One-time Pro keeps today's Pro features and security patches. Annual also includes consent logs and later features.", 'It also includes consent logs and later features.')}`
  },
]

const breadcrumbs = [
  { name: "Home", url: "https://www.cookie-banner.ca" },
  { name: "Free Cookie Banner Generator", url: "https://www.cookie-banner.ca/free-cookie-banner-generator" },
]

export default function FreeCookieBannerGeneratorPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Structured Data */}
      <StructuredData type="faq" data={faqItems} />
      <StructuredData type="breadcrumb" data={breadcrumbs} />

      <Header />

      <main>
        {/* Hero Section */}
        <HeroSection
          badge={{
            text: "Free plan, no credit card",
          }}
          title="Generate Your Free Cookie Banner"
          title2={byPricing("No Credit Card. Full Compliance. One Free Banner.", "No Credit Card. One Free Banner.")}
          description={`Step-by-step free generator for GDPR, CCPA, PIPEDA & Law 25. The free plan includes one banner. ${byPricing('Pro is $99 one-time or $99 a year.', `Paid plans start at ${NOW.starter}.`)} Comparing paid tools? See our free Cookiebot alternative.`}
          emailCapture={true}
          useGeometricBackground={true}
        />
        <div className="container mx-auto px-4 -mt-8 mb-8 text-center text-sm text-muted-foreground">
          <Link href="/" className="text-primary underline underline-offset-2 hover:text-primary/80">
            Product homepage
          </Link>
          {' · '}
          <Link href="/free-cookie-banner" className="text-primary underline underline-offset-2 hover:text-primary/80">
            Free vs Cookiebot &amp; OneTrust
          </Link>
          {' · '}
          <Link href="/builder" className="text-primary underline underline-offset-2 hover:text-primary/80">
            Open builder
          </Link>
        </div>

        {/* What You Get Free */}
        <section className="py-24 bg-muted/50">
          <div className="container mx-auto px-4">
            <div className="max-w-6xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  What You Get Free
                </h2>
                <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
                  What every free account includes
                </p>
              </div>

              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Every Privacy Law</h3>
                        <p className="text-muted-foreground text-sm">Modes for GDPR, CCPA and PIPEDA, plus a custom mode. Law 25 is a Pro geo rule.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Brand Customization</h3>
                        <p className="text-muted-foreground text-sm">Set your colours, logo, placement and animation to match your site.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">One Script Tag</h3>
                        <p className="text-muted-foreground text-sm">The same banner runs on every page where you paste the script tag.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Bilingual Support</h3>
                        <p className="text-muted-foreground text-sm">English and French are built in, which Quebec&apos;s Law 25 expects.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Script Control</h3>
                        <p className="text-muted-foreground text-sm">Google Analytics, Facebook Pixel and other scripts you add in the builder stay off until the visitor opts in.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Consent Logging</h3>
                        <p className="text-muted-foreground text-sm">Every consent transaction is logged with timestamps for your audit trail.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Google Consent Mode V2</h3>
                        <p className="text-muted-foreground text-sm">Integrates with Google Consent Mode V2 to maintain analytics while respecting consent.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Zero Performance Impact</h3>
                        <p className="text-muted-foreground text-sm">About {BANNER_KB} KB gzipped script. Loads asynchronously with does not block HTML parsing.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Free vs Paid Comparison */}
        <section className="py-24 bg-background">
          <div className="container mx-auto px-4">
            <div className="max-w-5xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  Free vs Pro
                </h2>
                <p className="text-xl text-muted-foreground">
                  The free plan covers one banner. Pro adds more.
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-8">
                <Card className="border-2">
                  <CardHeader className="text-center">
                    <CardTitle className="text-2xl">Free Plan</CardTitle>
                    <p className="text-4xl font-bold text-foreground mt-2">$0</p>
                    <p className="text-muted-foreground">No credit card required</p>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-3">
                      {[
                        '1 banner (1 website)',
                        ...byPricing([], [NOW.freeViews]),
                        'GDPR, CCPA & PIPEDA modes',
                        'Brand customization',
                        'Holds back scripts you add',
                        'Google Consent Mode V2',
                        'Bilingual (EN/FR)',
                        `About ${BANNER_KB} KB, loads async`,
                      ].map((feature) => (
                        <li key={feature} className="flex items-center gap-3">
                          <CheckCircle className="h-5 w-5 text-primary flex-shrink-0" />
                          <span className="text-muted-foreground">{feature}</span>
                        </li>
                      ))}
                    </ul>
                    <Link href="/auth/signup" className="block mt-8">
                      <Button className="w-full" size="lg">
                        Start free
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>

                <Card className="border-2 border-primary/50">
                  <CardHeader className="text-center">
                    <CardTitle className="text-2xl">Pro Plan</CardTitle>
                    <p className="text-4xl font-bold text-foreground mt-2">{byPricing('$99', NOW.proUsd)}</p>
                    <p className="text-muted-foreground">{byPricing('One-time payment', 'a year')}</p>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-3">
                      {[
                        'Everything in Free',
                        'No banner limit',
                        'GA4 analytics dashboard',
                        'Priority support',
                      ].map((feature) => (
                        <li key={feature} className="flex items-center gap-3">
                          <CheckCircle className="h-5 w-5 text-primary flex-shrink-0" />
                          <span className="text-muted-foreground">{feature}</span>
                        </li>
                      ))}
                    </ul>
                    <Link href="/pricing" className="block mt-8">
                      <Button variant="outline" className="w-full" size="lg">
                        View Pricing
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Why Free? */}
        <section className="py-24 bg-muted/50">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto">
              <div className="text-center mb-8">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  Why Free?
                </h2>
              </div>

              <div className="p-8 bg-primary/5 border border-primary/20 rounded-lg">
                <p className="text-lg text-muted-foreground mb-4">
                  We want you to try it before paying. The free plan includes the regional consent modes, brand customization, and holding back the scripts you add until the visitor opts in.
                </p>
                <p className="text-lg text-muted-foreground mb-4">
                  {byPricing('The free plan stays free. When you need analytics, team collaboration or more than one banner, Pro is $99 one-time or $99 a year.', `Free covers ${NOW.freeViews}. When your site gets busier, Starter is ${NOW.starter}. When you need analytics, team collaboration or more than one banner, Pro is ${NOW.pro}.`)}
                </p>
                <p className="text-lg font-medium text-foreground">
                  {byPricing('Many competitors charge $9-15 a month. Here you can pay nothing, or $99 once.', `Many competitors charge $9-15 a month. Here you can pay nothing, or from ${NOW.starter}.`)}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="py-24 bg-background">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  How It Works
                </h2>
                <p className="text-xl text-muted-foreground">
                  Generate your free cookie banner in about 5 minutes
                </p>
              </div>

              <div className="space-y-8">
                <Card className="border-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                      <span className="bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold">1</span>
                      Enter Your Website URL
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      We scan your site to detect existing cookies, tracking scripts (Google Analytics, Facebook Pixel, etc.), and branding. Those details are pulled in so your banner starts out matching your site.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                      <span className="bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold">2</span>
                      Customize Your Design
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      Use the visual builder to change the banner position, colours, logo, animation and text. The preview updates as you type, so the banner can look like part of your site.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                      <span className="bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold">3</span>
                      Add One Script Tag
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid md:grid-cols-2 gap-6">
                      <p className="text-muted-foreground">
                        Copy one script tag into your site&apos;s &lt;head&gt; section. It works on WordPress, Shopify, Squarespace, Wix or any custom site, with no plugin.
                      </p>
                      <div className="bg-card border rounded-lg p-4 font-mono text-sm overflow-x-auto">
                        <pre className="text-muted-foreground">{`<!-- Cookie Banner -->
<script src="https://www.cookie-banner.ca
  /api/v1/banner.js?id=YOUR_ID">
</script>`}</pre>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                      <span className="bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold">4</span>
                      Pick a Mode for Your Region
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground mb-4">
                      Choose a mode in the builder to match the rules where your visitors are:
                    </p>
                    <ul className="space-y-2 text-muted-foreground">
                      <li className="flex items-start gap-2">
                        <CheckCircle className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                        <span><strong className="text-foreground">GDPR opt-in</strong> for EU visitors: scripts you add stay off until visitors opt in</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                        <span><strong className="text-foreground">CCPA opt-out</strong> for California: includes a &quot;Do Not Sell&quot; link</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                        <span><strong className="text-foreground">Law 25 bilingual</strong> for Quebec: French and English consent (Pro geo rule)</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                        <span><strong className="text-foreground">PIPEDA</strong> for the rest of Canada: meaningful consent</span>
                      </li>
                    </ul>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Works on Every Platform */}
        <section className="py-24 bg-muted/50">
          <div className="container mx-auto px-4">
            <div className="max-w-6xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  Works on Every Platform
                </h2>
                <p className="text-xl text-muted-foreground">
                  One script tag, no plugin needed
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {[
                  { name: 'WordPress', link: '/integrations/wordpress' },
                  { name: 'Shopify', link: '/integrations/shopify' },
                  { name: 'Squarespace', link: '/integrations/squarespace' },
                  { name: 'Wix', link: '/integrations/wix' },
                  { name: 'React', link: '/integrations/react' },
                  { name: 'Google Tag Manager', link: '/integrations/google-tag-manager' },
                ].map((platform) => (
                  <Link key={platform.name} href={platform.link}>
                    <Card className="border-2 hover:border-primary/50 transition-colors text-center">
                      <CardContent className="py-6">
                        <p className="font-semibold text-foreground">{platform.name}</p>
                        <p className="text-xs text-muted-foreground mt-1">View guide</p>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-24 bg-background">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  Free Cookie Banner FAQ
                </h2>
                <p className="text-xl text-muted-foreground">
                  Common questions about our free cookie banner generator
                </p>
              </div>

              <div className="space-y-6">
                {faqItems.map((item) => (
                  <Card key={item.question} className="border-2">
                    <CardHeader>
                      <CardTitle>{item.question}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-muted-foreground">{item.answer}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Related Resources */}
        <section className="py-24 bg-muted/50">
          <div className="container mx-auto px-4">
            <div className="max-w-6xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  Related Resources
                </h2>
              </div>

              <div className="grid md:grid-cols-3 gap-8">
                <Card className="border-2">
                  <CardHeader>
                    <CardTitle className="text-lg">CCPA Cookie Banner</CardTitle>
                    <p className="text-sm text-muted-foreground">CCPA cookie banner for California</p>
                  </CardHeader>
                  <CardContent>
                    <Link href="/ccpa-cookie-banner">
                      <Button variant="outline" className="w-full">
                        Learn More <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <CardTitle className="text-lg">Law 25 Cookie Banner</CardTitle>
                    <p className="text-sm text-muted-foreground">Law 25 cookie banner in French and English</p>
                  </CardHeader>
                  <CardContent>
                    <Link href="/law-25-cookie-banner">
                      <Button variant="outline" className="w-full">
                        Learn More <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <CardTitle className="text-lg">Cookie Scanner</CardTitle>
                    <p className="text-sm text-muted-foreground">Free tool to audit your site&apos;s cookies</p>
                  </CardHeader>
                  <CardContent>
                    <Link href="/tools/cookie-scanner">
                      <Button variant="outline" className="w-full">
                        Scan Now <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <FinalCTA />
      </main>

      <Footer />
    </div>
  )
}
