'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import {
  Code,
  CheckCircle,
  AlertTriangle,
  FileText,
  Globe,
  Zap,
  Clock,
  Shield,
  ArrowRight,
  Circle,
  Paintbrush,
  Gauge,
  Building2,
  Target,
  ShoppingCart,
  Newspaper,
  PenTool,
  Monitor,
  ChevronDown,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { BrandTile } from '@/components/integrations/brand-logos'
import { InnerHero } from '@/components/integrations/inner-hero'
import { IntegrationFinalCta } from '@/components/integrations/final-cta'
import { CodeWindow } from '@/components/integrations/code-window'
import { Pill } from '@/components/integrations/pill'
import { Header } from '@/components/landing/header'
import { Footer } from '@/components/landing/footer'
import { motion } from 'framer-motion'
import { StructuredData } from '@/components/seo/structured-data'
import { useState } from 'react'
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

const faqData = [
  {
    question: 'How do I add a cookie banner to WordPress without a plugin?',
    answer:
      'Generate your banner with our visual builder, then paste one script tag into WPCode or your theme header. You don\'t need a cookie consent plugin. It takes about 5 minutes.',
  },
  {
    question: 'Is a cookie banner required on WordPress sites?',
    answer:
      'If the site sets non-essential cookies, EU GDPR expects opt-in, Quebec Law 25 expects express consent, and PIPEDA expects meaningful consent. California CCPA is an opt-out of sale or sharing, not the same opt-in. A banner does not make the site compliant. The GDPR fine ceiling is a matter of EU law, not a result this product prevents.',
  },
  {
    question: 'Will this slow down my WordPress site?',
    answer:
      `The install is one async script tag, so it does not block HTML parsing. A standard banner is about ${BANNER_KB} KB gzipped. That is not a promise about Core Web Vitals or rankings.`,
  },
  {
    question: 'Does it work with caching plugins like WP Rocket or W3 Total Cache?',
    answer:
      'Yes. Because the banner runs entirely on the client side from a single script tag, it works with every caching plugin and CDN setup. There are no server-side dependencies, PHP sessions, or database queries that could conflict with your cache layer.',
  },
  {
    question: 'What is the difference between this and a WordPress cookie plugin?',
    answer:
      'Cookie plugins install PHP, database tables, and an admin screen. This product is one async script tag. It can set consent choices for GDPR, PIPEDA, and CCPA. It does not make a site compliant, and it does not block cookies set by other code.',
  },
  {
    question: 'Can I add an accessibility widget to my WordPress site?',
    answer: 'Yes, for free. The banner script also loads our Accessibility Menu, which lets visitors enlarge text, raise contrast, stop animations and have the page read aloud. Turn it on in the builder under Accessibility. It does not make a site ADA, AODA or WCAG compliant on its own.',
  },
]

const painPoints = [
  {
    icon: Zap,
    title: 'Plugin bloat is real',
    description:
      'The average WordPress cookie plugin adds 150-300 KB of JavaScript, extra database queries, and admin-side overhead. Your visitors pay the performance tax on every page load.',
  },
  {
    icon: Shield,
    title: 'GDPR fines are not theoretical',
    description:
      'Regulators issued over 2 billion euros in GDPR fines in 2024. If your WordPress site sets non-essential cookies before getting consent, you are out of step with GDPR.',
  },
  {
    icon: AlertTriangle,
    title: 'Plugin conflicts break sites',
    description:
      'Cookie plugins hook into wp_head, modify headers, and conflict with caching layers. When two plugins fight over the same hook, your visitors see a broken site.',
  },
  {
    icon: Clock,
    title: 'Configuration takes hours',
    description:
      'Most cookie plugins have 30+ settings screens, script-scanning tools, and auto-categorization that never quite works. You end up manually tagging every script anyway.',
  },
]

const themes = [
  { name: 'Astra', description: 'Lightweight and fast', icon: Paintbrush },
  { name: 'GeneratePress', description: 'Performance-focused', icon: Gauge },
  { name: 'Divi', description: 'Visual page builder', icon: Building2 },
  { name: 'OceanWP', description: 'WooCommerce-ready', icon: Target },
  { name: 'Storefront', description: 'Official WooCommerce theme', icon: ShoppingCart },
  { name: 'Newspaper', description: 'Magazine and news', icon: Newspaper },
  { name: 'Elementor Hello', description: 'Minimal starter theme', icon: PenTool },
  { name: 'Twenty Twenty-Four', description: 'Default block theme', icon: Monitor },
]

function FAQItem({ question, answer, index }: { question: string; answer: string; index: number }) {
  const [open, setOpen] = useState(false)

  return (
    <motion.div
      custom={index}
      variants={cardVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true }}
    >
      <button
        onClick={() => setOpen(!open)}
        className="w-full text-left border border-border rounded-lg bg-background p-6 transition-shadow duration-150 hover:shadow-md"
      >
        <div className="flex items-start justify-between gap-4">
          <h3 className="font-heading text-base sm:text-lg font-medium text-foreground pr-4">
            {question}
          </h3>
          <ChevronDown
            className={`h-5 w-5 text-muted-foreground shrink-0 mt-0.5 transition-transform duration-200 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </div>
        {open && (
          <p className="mt-4 text-sm text-muted-foreground leading-relaxed">
            {answer}
          </p>
        )}
      </button>
    </motion.div>
  )
}

export default function WordPressIntegrationPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <StructuredData
        type="faq"
        data={faqData}
      />
      <main>
        {/* ───────────── Hero ───────────── */}
        <InnerHero
          eyebrow="WordPress Integration"
          logo={<BrandTile brand="wordpress" size="lg" />}
          title={<>WordPress Cookie Banner<br />No Plugin Required</>}
          sub={`Most WordPress cookie plugins add 200+ KB and slow every page load. Ours is 1 script tag, about ${BANNER_KB} KB gzipped, and takes 5 minutes to install.`}
          primary={{ label: "Create My WordPress Banner", href: "/builder" }}
          secondary={{ label: "View Installation Guide", href: "#how-to-add" }}
        >
          <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <li className="flex items-center gap-1.5"><CheckCircle className="h-4 w-4 text-primary" aria-hidden="true" />About {BANNER_KB} KB gzipped</li>
            <li className="flex items-center gap-1.5"><CheckCircle className="h-4 w-4 text-primary" aria-hidden="true" />GDPR + PIPEDA + CCPA</li>
            <li className="flex items-center gap-1.5"><CheckCircle className="h-4 w-4 text-primary" aria-hidden="true" />{byPricing('$99 one-time', `Free, or from ${NOW.starter}`)}</li>
          </ul>
        </InnerHero>

        {/* ───────────── Why WordPress Needs a Cookie Banner ───────────── */}
        <section className="py-16 border-t border-border bg-muted/30">
          <div className="container max-w-7xl px-4 sm:px-6 mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-12"
            >
              <h2 className="font-heading text-2xl md:text-3xl font-medium text-foreground mb-3">
                Why Does Your WordPress Site Need a Cookie Banner?
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                If your site runs Google Analytics, WooCommerce, Facebook Pixel, or any
                ad network, it sets cookies. Privacy laws require you to ask first.
              </p>
            </motion.div>

            <div className="grid md:grid-cols-2 gap-4 max-w-5xl mx-auto">
              {painPoints.map((point, i) => {
                const Icon = point.icon
                return (
                  <motion.div
                    key={point.title}
                    custom={i}
                    variants={cardVariants}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true, margin: '-50px' }}
                  >
                    <Card className="h-full border border-border bg-background transition-shadow duration-150 hover:shadow-md">
                      <CardHeader>
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                            <Icon className="h-5 w-5 text-primary" />
                          </div>
                          <CardTitle className="font-heading text-lg font-medium text-foreground">
                            {point.title}
                          </CardTitle>
                        </div>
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

        {/* ───────────── How to Add a Cookie Banner to WordPress ───────────── */}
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
                How to Add a Cookie Banner to WordPress
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Three approaches, same result. Pick the one that matches your comfort level with WordPress.
              </p>
            </motion.div>

            <div className="max-w-4xl mx-auto space-y-6">
              {/* Method 1: WPCode Plugin (Easiest) */}
              <motion.div custom={0} variants={cardVariants} initial="hidden" whileInView="visible" viewport={{ once: true }}>
                <div className="relative overflow-hidden rounded-lg border-2 border-primary/30 bg-background p-6 sm:p-8">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                        <FileText className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <div className="text-xs font-medium text-muted-foreground mb-0.5">Option 1</div>
                        <h3 className="font-heading text-lg font-medium text-foreground">
                          Use WPCode Plugin
                        </h3>
                      </div>
                    </div>
                    <Pill variant="primary" className="w-fit">Recommended</Pill>
                  </div>

                  <p className="text-sm text-muted-foreground mb-6 leading-relaxed max-w-2xl">
                    The easiest way. Install a free plugin, paste your script, done. No file editing, no coding.
                  </p>

                  <ol className="list-decimal list-inside space-y-3 text-sm text-muted-foreground mb-6">
                    <li>In WordPress, go to <strong>Plugins &rarr; Add New</strong> and search for <strong>&quot;WPCode&quot;</strong></li>
                    <li>Install and activate it</li>
                    <li>Go to <strong>Code Snippets &rarr; Header &amp; Footer</strong></li>
                    <li>Paste your banner script into the <strong>&quot;Header&quot;</strong> section:</li>
                  </ol>

                  <CodeWindow code={`<!-- Paste into the "Header" field in WPCode -->
<script src="https://www.cookie-banner.ca/api/v1/banner.js?id=YOUR_BANNER_ID" async></script>`} />

                  <p className="text-xs text-muted-foreground mb-6">
                    Replace <code className="bg-muted px-1 rounded font-mono">YOUR_BANNER_ID</code> with the ID from your dashboard&apos;s <strong>Code</strong> tab. Then click <strong>Save Changes</strong>.
                  </p>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <ul className="space-y-2">
                      <li className="flex items-start gap-2 text-sm text-muted-foreground">
                        <CheckCircle className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                        <span>No code editing required</span>
                      </li>
                      <li className="flex items-start gap-2 text-sm text-muted-foreground">
                        <CheckCircle className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                        <span>Survives theme switches and updates</span>
                      </li>
                    </ul>
                    <ul className="space-y-2">
                      <li className="flex items-start gap-2 text-sm text-muted-foreground">
                        <CheckCircle className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                        <span>Works with every WordPress theme</span>
                      </li>
                      <li className="flex items-start gap-2 text-sm text-muted-foreground">
                        <CheckCircle className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                        <span>Takes under 2 minutes</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </motion.div>

              {/* Method 2: Block Editor */}
              <motion.div custom={1} variants={cardVariants} initial="hidden" whileInView="visible" viewport={{ once: true }}>
                <div className="relative overflow-hidden rounded-lg border border-border bg-background p-6 sm:p-8">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                        <Globe className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <div className="text-xs font-medium text-muted-foreground mb-0.5">Option 2</div>
                        <h3 className="font-heading text-lg font-medium text-foreground">
                          Full Site Editor (Block Themes)
                        </h3>
                      </div>
                    </div>
                    <Pill className="text-xs w-fit">No plugins needed</Pill>
                  </div>

                  <p className="text-sm text-muted-foreground mb-6 leading-relaxed max-w-2xl">
                    Using a block theme like Twenty Twenty-Four? You don't need a plugin. Add a Custom HTML block.
                  </p>

                  <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground mb-6">
                    <li>Go to <strong>Appearance &rarr; Editor</strong></li>
                    <li>Select <strong>Template Parts &rarr; Header</strong></li>
                    <li>Add a <strong>Custom HTML</strong> block</li>
                    <li>Paste your banner script:</li>
                  </ol>

                  <CodeWindow code={`<script src="https://www.cookie-banner.ca/api/v1/banner.js?id=YOUR_BANNER_ID" async></script>`} />

                  <div className="grid sm:grid-cols-2 gap-4">
                    <ul className="space-y-2">
                      <li className="flex items-start gap-2 text-sm text-muted-foreground">
                        <CheckCircle className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                        <span>Native WordPress, no plugins</span>
                      </li>
                    </ul>
                    <ul className="space-y-2">
                      <li className="flex items-start gap-2 text-sm text-muted-foreground">
                        <AlertTriangle className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                        <span>Only works with block-based themes</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </motion.div>

              {/* Method 3: functions.php (Advanced) */}
              <motion.div custom={2} variants={cardVariants} initial="hidden" whileInView="visible" viewport={{ once: true }}>
                <div className="relative overflow-hidden rounded-lg border border-border bg-background p-6 sm:p-8">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                        <Code className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <div className="text-xs font-medium text-muted-foreground mb-0.5">Option 3</div>
                        <h3 className="font-heading text-lg font-medium text-foreground">
                          Add to functions.php
                        </h3>
                      </div>
                    </div>
                    <Pill className="text-xs w-fit">Developers only</Pill>
                  </div>

                  <p className="text-sm text-muted-foreground mb-6 leading-relaxed max-w-2xl">
                    For developers who prefer no plugins. Add to your <strong>child theme&apos;s</strong>{' '}
                    <code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono">functions.php</code>.
                  </p>

                  <CodeWindow code={`// Add to your child theme's functions.php
function add_cookie_banner_script() {
    echo '<script src="https://www.cookie-banner.ca/api/v1/banner.js?id=YOUR_BANNER_ID" async></script>';
}
add_action('wp_head', 'add_cookie_banner_script');`} />

                  <div className="grid sm:grid-cols-2 gap-4">
                    <ul className="space-y-2">
                      <li className="flex items-start gap-2 text-sm text-muted-foreground">
                        <CheckCircle className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                        <span>Zero plugin overhead</span>
                      </li>
                    </ul>
                    <ul className="space-y-2">
                      <li className="flex items-start gap-2 text-sm text-muted-foreground">
                        <AlertTriangle className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                        <span>Must use a child theme — parent updates will overwrite</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </motion.div>

              {/* Troubleshooting: CSP */}
              <motion.div custom={3} variants={cardVariants} initial="hidden" whileInView="visible" viewport={{ once: true }}>
                <div className="relative overflow-hidden rounded-lg border border-border bg-muted/40 p-6 sm:p-8">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                      <Shield className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-heading text-lg font-medium text-foreground">
                        Banner not showing? Check your Content Security Policy
                      </h3>
                    </div>
                  </div>

                  <p className="text-sm text-muted-foreground mb-4 leading-relaxed max-w-2xl">
                    If your WordPress site has a security plugin (Sucuri, Wordfence, Headers Security, etc.) that sets a <strong>Content Security Policy (CSP)</strong>, you may need to whitelist our domain. Add these to your CSP:
                  </p>

                  <CodeWindow code={`script-src: https://www.cookie-banner.ca
connect-src: https://www.cookie-banner.ca
style-src: https://fonts.googleapis.com`} />

                  <p className="text-sm text-muted-foreground leading-relaxed">
                    <strong>How to check:</strong> Open your browser&apos;s DevTools (F12) &rarr; Console tab. If you see a message like{' '}
                    <code className="text-xs bg-muted px-1 rounded font-mono">Refused to load the script... violates Content Security Policy</code>,
                    this is the issue. Contact your hosting provider or check your security plugin&apos;s CSP settings.
                  </p>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ───────────── Theme Compatibility ───────────── */}
        <section className="py-16 border-t border-border bg-muted/30">
          <div className="container max-w-7xl px-4 sm:px-6 mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-12"
            >
              <h2 className="font-heading text-2xl md:text-3xl font-medium text-foreground mb-3">
                Does It Work with My WordPress Theme?
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Yes. A script tag works with every WordPress theme because it runs in the browser, not in PHP.
                Here are the themes our users run most often.
              </p>
            </motion.div>

            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 max-w-6xl mx-auto">
              {themes.map((theme, i) => {
                const ThemeIcon = theme.icon
                return (
                  <motion.div
                    key={theme.name}
                    custom={i}
                    variants={cardVariants}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true, margin: '-50px' }}
                  >
                    <Card className="text-center border border-border bg-background h-full">
                      <CardContent className="p-6">
                        <div className="w-10 h-10 bg-primary/10 rounded-md flex items-center justify-center mx-auto mb-4">
                          <ThemeIcon className="h-5 w-5 text-primary" />
                        </div>
                        <h3 className="font-heading font-medium text-foreground mb-1">{theme.name}</h3>
                        <p className="text-sm text-muted-foreground">{theme.description}</p>
                      </CardContent>
                    </Card>
                  </motion.div>
                )
              })}
            </div>

            <motion.p
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="text-center text-sm text-muted-foreground mt-8"
            >
              Works with every WordPress theme. If it runs on WordPress, it works with our banner.
            </motion.p>
          </div>
        </section>

        {/* ───────────── WordPress vs Plugin Comparison ───────────── */}
        <section className="py-16 bg-background">
          <div className="container max-w-7xl px-4 sm:px-6 mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-12"
            >
              <h2 className="font-heading text-2xl md:text-3xl font-medium text-foreground mb-3">
                How Does This Compare to WordPress Cookie Plugins?
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Side-by-side with the most popular WordPress GDPR cookie plugins.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="max-w-4xl mx-auto"
            >
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="text-left font-heading font-medium text-foreground p-4" />
                      <th className="text-center font-heading font-medium text-foreground p-4">
                        Cookie Banner
                      </th>
                      <th className="text-center font-heading font-medium text-muted-foreground p-4">
                        CookieYes
                      </th>
                      <th className="text-center font-heading font-medium text-muted-foreground p-4">
                        Complianz
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { label: 'Script size', ours: `About ${BANNER_KB} KB gzipped`, a: '~180 KB', b: '~220 KB' },
                      { label: 'Database tables', ours: '0', a: '3+', b: '5+' },
                      { label: 'Admin UI overhead', ours: 'None', a: 'Full dashboard', b: 'Wizard + settings' },
                      { label: 'GDPR + PIPEDA + CCPA', ours: 'Yes', a: 'Yes', b: 'Yes' },
                      { label: 'Pricing', ours: byPricing('$99 one-time', `Free, or from ${NOW.starter}`), a: '$99/yr', b: '$45/yr' },
                      { label: 'Cache-friendly', ours: 'Always', a: 'Varies', b: 'Varies' },
                    ].map((row, i) => (
                      <tr key={row.label} className={i % 2 === 0 ? 'bg-background' : 'bg-muted/20'}>
                        <td className="p-4 font-medium text-foreground">{row.label}</td>
                        <td className="p-4 text-center font-semibold text-foreground">{row.ours}</td>
                        <td className="p-4 text-center text-muted-foreground">{row.a}</td>
                        <td className="p-4 text-center text-muted-foreground">{row.b}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ───────────── FAQ ───────────── */}
        <section className="py-16 border-t border-border bg-muted/30">
          <div className="container max-w-7xl px-4 sm:px-6 mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-12"
            >
              <h2 className="font-heading text-2xl md:text-3xl font-medium text-foreground mb-3">
                WordPress Cookie Banner FAQ
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Common questions about adding cookie consent to WordPress without a plugin.
              </p>
            </motion.div>

            <div className="max-w-3xl mx-auto space-y-3">
              {faqData.map((faq, i) => (
                <FAQItem key={i} question={faq.question} answer={faq.answer} index={i} />
              ))}
            </div>
            <AccessibilityWidgetLink platform="WordPress" />
          </div>
        </section>

        {/* ───────────── Final CTA ───────────── */}
        <IntegrationFinalCta
          note="5-minute setup, no plugin needed"
          title="Stop Overpaying for a Cookie Banner"
          body={`One script tag. About ${BANNER_KB} KB gzipped. Works with every WordPress theme, caching plugin, and CDN. Build your banner in the visual editor and paste it into your site.`}
          primary={{ label: "Build Your WordPress Banner", href: "/builder" }}
          secondary={{ label: "View Pricing", href: "/pricing" }}
        />
      </main>
      <Footer />
    </div>
  )
}
