'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Pill } from '@/components/integrations/pill'
import { InnerHero } from '@/components/integrations/inner-hero'
import { IntegrationFinalCta } from '@/components/integrations/final-cta'
import {
  Shield,
  Globe,
  ArrowRight,
  Scale,
  Leaf,
  FileCheck,
  Check,
  X,
  Circle,
  MapPin,
} from 'lucide-react'
import { Header } from '@/components/landing/header'
import { Footer } from '@/components/landing/footer'
import { StructuredData } from '@/components/seo/structured-data'
import { motion } from 'framer-motion'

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

const frameworks = [
  {
    slug: 'gdpr',
    name: 'GDPR',
    fullName: 'General Data Protection Regulation',
    jurisdiction: 'European Union / EEA',
    icon: Shield,
    description:
      'The strictest cookie consent law in the world. If anyone in the EU visits your site, GDPR applies to you regardless of where your business is based. Requires explicit opt-in before any non-essential cookies load.',
    consentModel: 'Opt-in',
    consentDetail: 'Users must actively consent before any non-essential cookies are set. Pre-checked boxes and implied consent are not valid.',
    fines: 'Up to \u20AC20M or 4% of global annual revenue',
    appliesWhen: 'Any EU/EEA visitor accesses your site',
    highlights: [
      'Explicit opt-in consent required before cookies load',
      'Right to withdraw consent at any time',
      'Cookie banner must not use dark patterns',
      'Granular consent by cookie category required',
    ],
  },
  {
    slug: 'ccpa',
    name: 'CCPA / CPRA',
    fullName: 'California Consumer Privacy Act',
    jurisdiction: 'California, USA',
    icon: Scale,
    description:
      'California\'s privacy law uses an opt-out model for cookies. Cookies can load by default, but you must provide a "Do Not Sell or Share" link and honor Global Privacy Control signals from browsers.',
    consentModel: 'Opt-out',
    consentDetail: 'Cookies can load by default, but users must be able to opt out of data sale and sharing at any time.',
    fines: 'Up to $8,547 per intentional violation (from 2027)',
    appliesWhen: 'For-profit business serves CA residents and meets revenue or data thresholds',
    highlights: [
      '"Do Not Sell or Share My Personal Information" link required',
      'Must honor Global Privacy Control (GPC) browser signals',
      'Right to know what data is collected and request deletion',
      'No pre-consent needed but opt-out must be available',
    ],
  },
  {
    slug: 'pipeda',
    name: 'PIPEDA',
    fullName: 'Personal Information Protection and Electronic Documents Act',
    jurisdiction: 'Canada',
    icon: Leaf,
    description:
      'Canada\'s federal privacy law requires meaningful consent for collecting personal information through cookies. Quebec\'s Law 25 adds GDPR-like opt-in requirements for Quebec residents.',
    consentModel: 'Meaningful consent',
    consentDetail: 'Users must understand what they are consenting to. Implied consent is acceptable for non-sensitive data with clear notice.',
    fines: 'PIPEDA: up to $100K for specified offences. Quebec Law 25: up to $10M or 2% (administrative), or $25M or 4% (penal)',
    appliesWhen: 'Commercial activities across Canada',
    highlights: [
      'Meaningful consent required (not just a click)',
      'Quebec Law 25 requires GDPR-like opt-in consent',
      'Bilingual support (EN/FR) recommended for Quebec',
      'Enforced by the Office of the Privacy Commissioner',
    ],
  },
]

const comparisonRows = [
  {
    label: 'Consent Model',
    gdpr: 'Opt-in (explicit)',
    ccpa: 'Opt-out',
    pipeda: 'Meaningful consent',
  },
  {
    label: 'Cookie Banner Required?',
    gdpr: true,
    ccpa: 'Recommended',
    pipeda: true,
  },
  {
    label: 'Pre-consent Blocking',
    gdpr: true,
    ccpa: false,
    pipeda: 'Depends on sensitivity',
  },
  {
    label: 'Right to Withdraw',
    gdpr: true,
    ccpa: true,
    pipeda: true,
  },
  {
    label: 'GPC Signal Required',
    gdpr: false,
    ccpa: true,
    pipeda: false,
  },
  {
    label: 'Maximum Fines',
    gdpr: 'Up to \u20AC20M / 4%',
    ccpa: 'Up to $8,547/violation (2027)',
    pipeda: '$100K offence cap / QC up to $25M or 4%',
  },
  {
    label: 'Applies To',
    gdpr: 'Any site with EU visitors',
    ccpa: 'Businesses meeting CA thresholds',
    pipeda: 'Canadian commercial activity',
  },
]

const faqData = [
  {
    question: 'Which privacy law applies to my website?',
    answer:
      'It depends on where your visitors are located, not where your business is. If you have visitors from the EU, GDPR applies. If you serve California residents and meet revenue or data thresholds, CCPA applies. If you conduct commercial activity in Canada, PIPEDA applies. Most websites with international traffic need to comply with multiple laws simultaneously.',
  },
  {
    question: 'Do I need a cookie banner if my website only uses analytics?',
    answer:
      'In the EU, yes. Analytics cookies are non-essential under the GDPR and the ePrivacy Directive, so they need opt-in consent before they load. In the UK, PECR changed on 5 February 2026: cookies used only for statistics about that site, and cookies that only adapt how the site looks or works, can run without prior consent if people have a simple, free way to object. Advertising and any analytics tool that shares identifiers with a third party still need consent. Under CCPA, analytics cookies generally do not trigger the "Do Not Sell or Share" duty unless the data is sold or shared. Under PIPEDA, implied consent with clear notice may be enough for basic analytics. Quebec Law 25 still requires opt-in before non-essential identification or profiling technologies load.',
  },
  {
    question: 'Can one cookie banner comply with all three laws?',
    answer:
      'One banner can cover all three. With geo rules (Pro) you can set EU visitors to opt-in (GDPR), California visitors to opt-out with Do Not Sell (CCPA), and Canadian visitors to meaningful consent (PIPEDA), with opt-in for Quebec. You choose each mode yourself, and a banner alone doesn\'t make a site compliant.',
  },
  {
    question: 'What happens if I do not have a cookie banner?',
    answer:
      'The consequences depend on the law. EU GDPR fines can reach 20 million euros or 4% of global annual turnover. UK PECR fines, including for cookies, have matched that scale since 5 February 2026: up to £17.5 million or 4% of global annual turnover. From January 1, 2027, CCPA penalties are $2,849 per violation and $8,547 per intentional violation ($2,663 and $7,988 before), and each consumer can be a separate count. PIPEDA does not fine per cookie. Specified offences, such as failing to report a breach that creates a real risk of significant harm, can draw a fine of up to $100,000. Quebec Law 25 administrative penalties can reach $10 million or 2% of worldwide turnover, and penal fines can reach $25 million or 4%.',
  },
  {
    question: 'Are essential cookies exempt from consent requirements?',
    answer:
      'Yes. Cookies that are strictly necessary for the site to function, such as session cookies, shopping-cart cookies, security tokens, and load balancers, do not require consent. You still disclose them in your cookie policy. Analytics and advertising cookies are not strictly necessary. In the EU they need opt-in consent. In the UK, since 5 February 2026, low-risk statistical cookies and appearance cookies have a separate exception, with a simple free opt-out. Advertising cookies do not.',
  },
]

function ComparisonCell({ value }: { value: boolean | string }) {
  if (typeof value === 'boolean') {
    return value ? (
      <Check className="h-4 w-4 text-primary" />
    ) : (
      <X className="h-4 w-4 text-muted-foreground/40" />
    )
  }
  return <span className="text-sm">{value}</span>
}

export default function CompliancePage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        {/* Hero Section */}
        <InnerHero
          eyebrow="GDPR, CCPA, PIPEDA &amp; more"
          title={<>Cookie Compliance:<br />Which Privacy Law Applies to You?</>}
          sub="GDPR requires opt-in. CCPA requires opt-out. PIPEDA requires meaningful consent. UK PECR is separate: since 5 February 2026, low-risk statistics can use an opt-out, and advertising still needs consent. Here is what each rule means for your website."
          primary={{ label: 'Build Your Banner Free', href: '/builder', icon: <ArrowRight className="ml-2 h-4 w-4" /> }}
          secondary={{ label: 'Compare Frameworks', href: '#frameworks' }}
        />

        {/* Quick Decision Helper */}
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
                Which Cookie Consent Law Do You Need to Follow?
              </h2>
              <p className="text-muted-foreground max-w-xl mx-auto">
                Most websites need to comply with more than one framework. Start with where your visitors are located.
              </p>
            </motion.div>

            <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
              {[
                {
                  icon: Globe,
                  question: 'Do you have visitors from Europe?',
                  answer: 'You need GDPR compliance: explicit opt-in consent before any non-essential cookies load.',
                  link: '/compliance/gdpr',
                  label: 'GDPR Guide',
                },
                {
                  icon: MapPin,
                  question: 'Do you serve California residents?',
                  answer: 'You need CCPA compliance: opt-out controls and a "Do Not Sell" link for cookie data.',
                  link: '/compliance/ccpa',
                  label: 'CCPA Guide',
                },
                {
                  icon: Leaf,
                  question: 'Is your business or audience in Canada?',
                  answer: 'You need PIPEDA compliance: meaningful consent for cookies, plus Quebec Law 25 opt-in.',
                  link: '/compliance/pipeda',
                  label: 'PIPEDA Guide',
                },
              ].map((item, i) => {
                const ItemIcon = item.icon
                return (
                  <motion.div
                    key={item.label}
                    custom={i}
                    variants={cardVariants}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true }}
                  >
                    <Link href={item.link} className="group block">
                      <div className="rounded-lg border border-border bg-background p-6 h-full transition-shadow duration-150 hover:shadow-md">
                        <div className="flex items-center gap-3 mb-4">
                          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                            <ItemIcon className="h-5 w-5 text-primary" />
                          </div>
                          <Pill>
                            {item.label}
                          </Pill>
                        </div>
                        <h3 className="font-heading text-base font-medium text-foreground mb-2">
                          {item.question}
                        </h3>
                        <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                          {item.answer}
                        </p>
                        <span className="inline-flex items-center text-sm font-medium text-primary opacity-0 -translate-x-2 transition-shadow duration-150 group-hover:opacity-100 group-hover:translate-x-0">
                          Read the full guide <ArrowRight className="ml-1 h-3.5 w-3.5" />
                        </span>
                      </div>
                    </Link>
                  </motion.div>
                )
              })}
            </div>

            <motion.p
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.4 }}
              className="text-center text-sm text-muted-foreground mt-8 max-w-lg mx-auto"
            >
              Our cookie banner has modes for all three frameworks. You build one banner and set the mode for each region.
            </motion.p>
          </div>
        </section>

        {/* Framework Deep Dives */}
        <section id="frameworks" className="py-16 sm:py-20 bg-background">
          <div className="container max-w-7xl px-4 sm:px-6 mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-16"
            >
              <h2 className="font-heading text-2xl md:text-3xl font-medium text-foreground mb-3">
                What Does Each Privacy Law Require for Cookies?
              </h2>
              <p className="text-muted-foreground max-w-xl mx-auto">
                Each law takes a different approach to cookie consent. Here is what matters for your website.
              </p>
            </motion.div>

            <div className="space-y-8">
              {frameworks.map((fw, i) => {
                const Icon = fw.icon
                return (
                  <motion.div
                    key={fw.slug}
                    custom={i}
                    variants={cardVariants}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true, margin: '-50px' }}
                  >
                    <div className="relative overflow-hidden rounded-lg border border-border bg-card shadow-sm">

                      <div className="relative z-10 p-6 md:p-8">
                        {/* Header */}
                        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6">
                          <div className="flex items-start gap-4">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10">
                              <Icon className="h-5 w-5 text-primary" />
                            </div>
                            <div>
                              <h3 className="font-heading text-2xl font-medium text-foreground">
                                {fw.name}
                              </h3>
                              <p className="text-sm text-muted-foreground">
                                {fw.fullName} &middot; {fw.jurisdiction}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Pill>
                              {fw.consentModel}
                            </Pill>
                          </div>
                        </div>

                        {/* Body */}
                        <div className="grid md:grid-cols-2 gap-8">
                          {/* Left: Description + highlights */}
                          <div>
                            <p className="text-muted-foreground mb-5 leading-relaxed">
                              {fw.description}
                            </p>
                            <ul className="space-y-2.5">
                              {fw.highlights.map((h) => (
                                <li key={h} className="flex items-start gap-2.5 text-sm">
                                  <FileCheck className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
                                  <span className="text-foreground/90">{h}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          {/* Right: Key details */}
                          <div className="space-y-4">
                            <div className="rounded-lg bg-background/80 border border-border p-4">
                              <p className="text-xs font-medium text-muted-foreground mb-1.5">
                                Consent Model
                              </p>
                              <p className="text-sm text-foreground font-medium">
                                {fw.consentModel}
                              </p>
                              <p className="text-sm text-muted-foreground mt-1">
                                {fw.consentDetail}
                              </p>
                            </div>
                            <div className="rounded-lg bg-background/80 border border-border p-4">
                              <p className="text-xs font-medium text-muted-foreground mb-1.5">
                                Maximum Fines
                              </p>
                              <p className="text-sm text-foreground font-medium">
                                {fw.fines}
                              </p>
                            </div>
                            <div className="rounded-lg bg-background/80 border border-border p-4">
                              <p className="text-xs font-medium text-muted-foreground mb-1.5">
                                Applies When
                              </p>
                              <p className="text-sm text-foreground font-medium">
                                {fw.appliesWhen}
                              </p>
                            </div>

                            <Link
                              href={`/compliance/${fw.slug}`}
                              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary/80 transition-colors mt-2"
                            >
                              Read the full {fw.name} guide
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Side-by-Side Comparison Table */}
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
                GDPR vs CCPA vs PIPEDA: Cookie Requirements Compared
              </h2>
              <p className="text-muted-foreground max-w-xl mx-auto">
                See how the three major privacy frameworks differ at a glance.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.15 }}
              className="max-w-4xl mx-auto overflow-x-auto"
            >
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-4 pr-6 text-sm font-medium text-foreground w-[200px]">
                      Requirement
                    </th>
                    <th className="text-left py-4 px-4 text-sm font-medium text-foreground">
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4" />
                        GDPR
                      </div>
                    </th>
                    <th className="text-left py-4 px-4 text-sm font-medium text-foreground">
                      <div className="flex items-center gap-2">
                        <Scale className="h-4 w-4" />
                        CCPA
                      </div>
                    </th>
                    <th className="text-left py-4 px-4 text-sm font-medium text-foreground">
                      <div className="flex items-center gap-2">
                        <Leaf className="h-4 w-4" />
                        PIPEDA
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map((row) => (
                    <tr key={row.label} className="border-b border-border/60">
                      <td className="py-3.5 pr-6 text-sm text-muted-foreground font-medium">
                        {row.label}
                      </td>
                      <td className="py-3.5 px-4 text-sm text-foreground">
                        <ComparisonCell value={row.gdpr} />
                      </td>
                      <td className="py-3.5 px-4 text-sm text-foreground">
                        <ComparisonCell value={row.ccpa} />
                      </td>
                      <td className="py-3.5 px-4 text-sm text-foreground">
                        <ComparisonCell value={row.pipeda} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </motion.div>
          </div>
        </section>

        {/* FAQ */}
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
                Cookie Compliance FAQ
              </h2>
              <p className="text-muted-foreground max-w-xl mx-auto">
                Common questions about privacy laws and cookie consent requirements.
              </p>
            </motion.div>

            <div className="max-w-3xl mx-auto space-y-4">
              {faqData.map((item, i) => (
                <motion.div
                  key={item.question}
                  custom={i}
                  variants={cardVariants}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true }}
                  className="rounded-lg border border-border bg-background p-6"
                >
                  <h3 className="font-heading text-base font-medium text-foreground mb-2">
                    {item.question}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {item.answer}
                  </p>
                </motion.div>
              ))}
            </div>

            <StructuredData type="faq" data={faqData} />
          </div>
        </section>

        {/* Final CTA */}
        <IntegrationFinalCta
          note="One banner covers GDPR, CCPA &amp; PIPEDA"
          title="Cookie Compliance Doesn&apos;t Have to Be Confusing"
          body="With geo rules (Pro), our cookie banner can use a different consent model by visitor location: GDPR opt-in for Europe, CCPA opt-out for California, PIPEDA meaningful consent for Canada."
          primary={{ label: 'Build Your Cookie Banner', href: '/builder', icon: <ArrowRight className="ml-2 h-5 w-5" /> }}
        />
      </main>
      <Footer />
    </div>
  )
}
