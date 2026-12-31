'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  ShoppingCart,
  ArrowRight,
  Zap,
  Shield,
  Clock,
  CheckCircle,
  Circle,
  Palette,
  Copy,
  CheckCircle2,
  AlertTriangle,
  DollarSign,
  Code,
  Globe,
} from 'lucide-react'
import { BrandTile } from '@/components/integrations/brand-logos'
import { InnerHero } from '@/components/integrations/inner-hero'
import { IntegrationFinalCta } from '@/components/integrations/final-cta'
import { CodeWindow } from '@/components/integrations/code-window'
import { Pill } from '@/components/integrations/pill'
import { Header } from '@/components/landing/header'
import { Footer } from '@/components/landing/footer'
import { motion } from 'framer-motion'
import { StructuredData } from '@/components/seo/structured-data'
import { AccessibilityWidgetLink } from '@/components/accessibility/accessibility-widget-link'
import { byPricing, NOW } from '@/lib/pricing-words'
import { BANNER_KB } from '@/lib/banner-size'

const fadeUpVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 1,
      delay: 0.3 + i * 0.15,
      ease: [0.25, 0.4, 0.25, 1],
    },
  }),
}

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.6,
      delay: i * 0.1,
      ease: [0.25, 0.4, 0.25, 1],
    },
  }),
}

const sellingPoints = [
  { text: 'No Shopify App Required' },
  { text: byPricing('$99 One-Time vs $300+/Year App Subscriptions', `From ${NOW.starter} vs $300+/Year App Subscriptions`) },
  { text: `About ${BANNER_KB} KB gzipped -- Loaded async` },
]

const painPoints = [
  {
    icon: DollarSign,
    title: 'Apps drain your margins',
    description:
      byPricing('Shopify cookie consent apps charge $5-30/month. That is $60-360/year for a script that should cost you once.', 'Shopify cookie consent apps charge $5-30/month. That is $60-360/year for one script.'),
  },
  {
    icon: Zap,
    title: 'Apps slow your store down',
    description:
      'Most Shopify cookie apps load 200-500KB of JavaScript. Every extra 100ms of load time costs you 1% in conversions.',
  },
  {
    icon: AlertTriangle,
    title: 'Fines are real and growing',
    description:
      'GDPR fines reached EUR 2.1 billion in 2023. Canadian PIPEDA penalties hit $100K per violation. If you sell to the EU, UK, or Canada, you need consent management.',
  },
  {
    icon: Shield,
    title: 'Shopify built-in banner is not enough',
    description:
      'Shopify\'s native cookie banner only covers basic notice. It doesn\'t hold back third-party scripts, split consent into categories, or support Consent Mode V2.',
  },
]

const steps = [
  {
    number: '01',
    title: 'Build Your Banner',
    description:
      'Use the visual builder to match your Shopify theme. Pick colors, position, and consent categories.',
    icon: Palette,
    code: null,
  },
  {
    number: '02',
    title: 'Paste into theme.liquid',
    description:
      'Go to Online Store > Themes > Edit Code. Open theme.liquid and paste the script before the closing </head> tag.',
    icon: Copy,
    code: `<!-- In theme.liquid, before </head> -->
<script
  src="https://www.cookie-banner.ca/api/v1/banner.js?id=YOUR_BANNER_ID"
  async>
</script>`,
  },
  {
    number: '03',
    title: 'Save and Publish',
    description:
      'Click Save. Your cookie banner is live. With geo rules (Pro), it can show different consent options by visitor location.',
    icon: CheckCircle2,
    code: null,
  },
]

const comparisonData = [
  { feature: byPricing('Monthly cost', 'Cost'), us: byPricing('$0 (one-time $99)', `Free, or from ${NOW.starter}`), them: '$5-30/month' },
  { feature: 'Script size', us: `About ${BANNER_KB} KB gzipped`, them: '200-500KB' },
  { feature: 'Requires Shopify app install', us: 'No', them: 'Yes' },
  { feature: 'GDPR + CCPA + PIPEDA', us: 'Yes', them: 'Varies' },
  { feature: 'Google Consent Mode V2', us: 'Yes', them: 'Some' },
  { feature: 'Setup time', us: '5 minutes', them: '15-30 minutes' },
  { feature: 'Slows down store', us: 'No', them: 'Often' },
]

const platformFeatures = [
  {
    icon: ShoppingCart,
    title: 'Works with Every Shopify Theme',
    items: [
      'Dawn, Debut, Brooklyn, and all free themes',
      'Premium themes from ThemeForest and Out of the Sandbox',
      'Custom Liquid themes and headless Hydrogen storefronts',
      'Shopify Plus checkout extensibility',
    ],
  },
  {
    icon: Globe,
    title: 'Geo Rules by Visitor Location',
    items: [
      'Shows GDPR banner to EU and UK visitors',
      'Shows CCPA notice to California visitors',
      'Shows PIPEDA consent to Canadian visitors',
      'Hide the banner for regions you pick',
    ],
  },
  {
    icon: Code,
    title: 'Script Control',
    items: [
      'Holds back Google Analytics until consent is given',
      'Holds back Facebook Pixel, TikTok and Klaviyo tracking',
      'Cookies Shopify sets itself are outside the banner, so check them separately',
      'Sends Google Consent Mode V2 signals',
    ],
  },
  {
    icon: Zap,
    title: 'Optimized for E-Commerce',
    items: [
      'Does not interfere with cart or checkout flow',
      'Preserves conversion tracking after consent',
      'Works with Shopify Markets for multi-region stores',
      'Compatible with Shop Pay and accelerated checkout',
    ],
  },
]

export default function ShopifyIntegrationPage() {
  const faqData = [
    {
      question: 'Do I need a cookie banner on Shopify?',
      answer:
        'Yes, if your Shopify store receives visitors from the EU, UK, Canada, or California. GDPR requires explicit consent before setting non-essential cookies. PIPEDA and CCPA have similar requirements. Shopify sets analytics and marketing cookies by default, so you likely need a consent banner.',
    },
    {
      question: 'Can I add cookie consent to Shopify without an app?',
      answer:
        byPricing('Yes. You do not need a Shopify app to add cookie consent. Our solution is a single script tag that you paste into your theme.liquid file. Go to Online Store > Themes > Edit Code, open theme.liquid, and paste the script before the closing </head> tag. No app install, no app permissions, no monthly fees.', 'Yes. You do not need a Shopify app to add cookie consent. Our solution is a single script tag that you paste into your theme.liquid file. Go to Online Store > Themes > Edit Code, open theme.liquid, and paste the script before the closing </head> tag. No app install, no app permissions, and it is free to start. Paid plans are optional.'),
    },
    {
      question: 'How does this compare to Shopify cookie consent apps like Pandectes or Consentmo?',
      answer:
        `This is not a Shopify app. Paste one async script into theme.liquid. A standard banner is about ${BANNER_KB} KB gzipped. ${byPricing('Pro is $99 once or $99 per year.', `Paid plans start at ${NOW.starter}.`)} The banner can set consent choices for GDPR, CCPA, and PIPEDA. It does not make a store compliant.`,
    },
    {
      question: 'Does this work with Shopify Plus and Hydrogen?',
      answer:
        'Yes. For standard Shopify and Shopify Plus stores, paste the script into theme.liquid. For Hydrogen headless storefronts, add the script tag to your root layout component. The banner works the same way regardless of your Shopify plan.',
    },
    {
      question: 'Will a cookie banner slow down my Shopify store?',
      answer:
        `The script is about ${BANNER_KB} KB gzipped and uses the async attribute, so it does not block HTML parsing. That is not a Core Web Vitals or conversion promise.`,
    },
    {
      question: 'Can I add an accessibility widget to my Shopify site?',
      answer: 'Yes, for free. The banner script also loads our Accessibility Menu, which lets visitors enlarge text, raise contrast, stop animations and have the page read aloud. Turn it on in the builder under Accessibility. It does not make a site ADA, AODA or WCAG compliant on its own.',
    },
  ]

  return (
    <div className="min-h-screen bg-background">
      <StructuredData type="faq" data={faqData} />

      <Header />
      <main>
        {/* Hero Section */}
        <InnerHero
          eyebrow="Shopify Integration"
          logo={<BrandTile brand="shopify" size="lg" />}
          title={<>Shopify Cookie Banner<br />No App. 1 Script Tag. 5 Minutes.</>}
          primary={{ label: "Build My Shopify Banner", href: "/builder" }}
          secondary={{ label: "See How It Works", href: "#how-to-add" }}
        >
          <ul className="mt-6 flex max-w-2xl flex-col items-center gap-2 text-base text-muted-foreground sm:text-lg">
            {sellingPoints.map((point) => (
              <li key={point.text} className="flex items-center justify-center gap-2">
                <CheckCircle className="h-5 w-5 flex-shrink-0 text-primary" aria-hidden="true" />
                <span className="font-medium">{point.text}</span>
              </li>
            ))}
          </ul>
        </InnerHero>

        {/* Do You Need a Cookie Banner on Shopify? */}
        <section className="py-16 sm:py-20 border-t border-border bg-muted/30">
          <div className="container max-w-7xl px-4 sm:px-6 mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-12"
            >
              <h2 className="font-heading text-2xl md:text-3xl font-medium text-foreground mb-3">
                Do You Need a Cookie Banner on Shopify?
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                If your store gets visitors from the EU, UK, or Canada, the short answer is yes.
                Here is why most Shopify store owners get this wrong.
              </p>
            </motion.div>

            <div className="grid md:grid-cols-2 gap-6 max-w-5xl mx-auto">
              {painPoints.map((point, i) => {
                const PointIcon = point.icon
                return (
                  <motion.div
                    key={point.title}
                    custom={i}
                    variants={cardVariants}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true }}
                  >
                    <Card className="h-full border border-border bg-background">
                      <CardHeader>
                        <CardTitle className="font-heading flex items-center gap-2 text-foreground text-lg">
                          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10">
                            <PointIcon className="h-4 w-4 text-primary" />
                          </div>
                          {point.title}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {point.description}
                        </p>
                      </CardContent>
                    </Card>
                  </motion.div>
                )
              })}
            </div>
          </div>
        </section>

        {/* How to Add Cookie Consent to Shopify */}
        <section id="how-to-add" className="py-16 sm:py-20 bg-background">
          <div className="container max-w-7xl px-4 sm:px-6 mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-12"
            >
              <h2 className="font-heading text-2xl md:text-3xl font-medium text-foreground mb-3">
                How to Add Cookie Consent to Shopify
              </h2>
              <p className="text-muted-foreground max-w-xl mx-auto">
                You don't need an app or a developer. It's three steps in the Shopify theme editor.
              </p>
            </motion.div>

            <div className="max-w-4xl mx-auto space-y-8">
              {steps.map((step, i) => {
                const StepIcon = step.icon
                return (
                  <motion.div
                    key={step.number}
                    custom={i}
                    variants={cardVariants}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true }}
                    className="flex gap-6"
                  >
                    <div className="flex-shrink-0 flex flex-col items-center">
                      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                        <StepIcon className="h-5 w-5 text-primary" />
                      </div>
                      {i < steps.length - 1 && (
                        <div className="w-px h-full bg-border mt-2" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 pb-8">
                      <div className="text-xs font-medium text-muted-foreground mb-1">Step {parseInt(String(step.number), 10)}</div>
                      <h3 className="font-heading text-lg font-medium text-foreground mb-2">
                        {step.title}
                      </h3>
                      <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                        {step.description}
                      </p>
                      {step.code && (
                        <CodeWindow code={step.code} />
                      )}
                    </div>
                  </motion.div>
                )
              })}
            </div>

            <div className="text-center mt-10">
              <Button asChild size="lg" className="h-12 px-8 text-base font-medium">
                <Link href="/builder">
                  Build My Shopify Banner
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Shopify Cookie Consent App Alternative Comparison */}
        <section className="py-16 sm:py-20 border-t border-border bg-muted/30">
          <div className="container max-w-7xl px-4 sm:px-6 mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-12"
            >
              <h2 className="font-heading text-2xl md:text-3xl font-medium text-foreground mb-3">
                Is There a Better Alternative to Shopify Cookie Consent Apps?
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                See how a single script tag compares to monthly Shopify app subscriptions.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="max-w-3xl mx-auto"
            >
              <div className="overflow-hidden rounded-lg border border-border bg-background">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="px-4 py-3 text-left font-heading font-medium text-foreground">
                        Feature
                      </th>
                      <th className="px-4 py-3 text-center font-heading font-medium text-foreground">
                        Cookie Banner
                      </th>
                      <th className="px-4 py-3 text-center font-heading font-medium text-muted-foreground">
                        Shopify Apps
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparisonData.map((row, i) => (
                      <tr
                        key={row.feature}
                        className={i < comparisonData.length - 1 ? 'border-b border-border' : ''}
                      >
                        <td className="px-4 py-3 text-muted-foreground">{row.feature}</td>
                        <td className="px-4 py-3 text-center font-medium text-foreground">
                          {row.us}
                        </td>
                        <td className="px-4 py-3 text-center text-muted-foreground">{row.them}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>

            <div className="text-center mt-8">
              <Button asChild size="lg" className="h-12 px-8 text-base font-medium">
                <Link href="/builder">
                  <ShoppingCart className="mr-2 h-4 w-4" />
                  Switch from Shopify Apps
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Platform Features / Compatibility */}
        <section className="py-16 sm:py-20 bg-background">
          <div className="container max-w-7xl px-4 sm:px-6 mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-12"
            >
              <h2 className="font-heading text-2xl md:text-3xl font-medium text-foreground mb-3">
                What Makes This Work for Shopify Stores?
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Built for e-commerce. Tested on every major Shopify theme.
              </p>
            </motion.div>

            <div className="grid md:grid-cols-2 gap-6 max-w-5xl mx-auto">
              {platformFeatures.map((feature, i) => {
                const FeatureIcon = feature.icon
                return (
                  <motion.div
                    key={feature.title}
                    custom={i}
                    variants={cardVariants}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true }}
                  >
                    <Card className="h-full">
                      <CardHeader>
                        <CardTitle className="font-heading flex items-center gap-2 text-foreground text-lg">
                          <FeatureIcon className="h-5 w-5 text-primary" />
                          {feature.title}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="space-y-2.5 text-sm text-muted-foreground">
                          {feature.items.map((item) => (
                            <li key={item} className="flex items-start gap-2">
                              <CheckCircle className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  </motion.div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Trust Stats */}
        <section className="py-16 border-t border-border bg-muted/30">
          <div className="container max-w-7xl px-4 sm:px-6 mx-auto">
            <div className="max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-8">
              {[
                {
                  icon: Clock,
                  title: '5-Minute Setup',
                  desc: '1 script tag in your theme.liquid file',
                },
                {
                  icon: Shield,
                  title: 'GDPR, CCPA & PIPEDA',
                  desc: 'Modes for those laws. Geo rules are a Pro setting you configure.',
                },
                {
                  icon: Zap,
                  title: `About ${BANNER_KB} KB gzipped`,
                  desc: 'Loads async. Not a Core Web Vitals promise.',
                },
              ].map((item, i) => {
                const ItemIcon = item.icon
                return (
                  <motion.div
                    key={item.title}
                    custom={i}
                    variants={cardVariants}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true }}
                    className="flex flex-col items-center gap-3 text-center"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                      <ItemIcon className="h-5 w-5 text-primary" />
                    </div>
                    <p className="font-heading font-medium text-foreground">{item.title}</p>
                    <p className="text-sm text-muted-foreground">{item.desc}</p>
                  </motion.div>
                )
              })}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-16 sm:py-20 bg-background border-t border-border">
          <div className="container max-w-7xl px-4 sm:px-6 mx-auto">
            <div className="max-w-3xl mx-auto">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="text-center mb-12"
              >
                <h2 className="font-heading text-2xl md:text-3xl font-medium text-foreground mb-3">
                  Shopify Cookie Banner FAQ
                </h2>
                <p className="text-muted-foreground max-w-xl mx-auto">
                  Common questions about Shopify cookie consent, GDPR and app alternatives
                </p>
              </motion.div>

              <div className="space-y-6">
                {faqData.map((faq, index) => (
                  <motion.div
                    key={index}
                    custom={index}
                    variants={cardVariants}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true, margin: '-50px' }}
                  >
                    <Card className="border border-border bg-background">
                      <CardHeader>
                        <CardTitle className="font-heading text-lg">{faq.question}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-muted-foreground">{faq.answer}</p>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
              <AccessibilityWidgetLink platform="Shopify" />
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <IntegrationFinalCta
          note="No Shopify app required"
          title="Stop Paying Monthly for Cookie Consent"
          body="One script tag and one payment. Modes for GDPR, CCPA and PIPEDA on your Shopify store, without the app store markup."
          primary={{ label: "Build My Shopify Banner", href: "/builder" }}
        />
      </main>
      <Footer />
    </div>
  )
}
