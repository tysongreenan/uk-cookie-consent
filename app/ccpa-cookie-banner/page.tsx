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
  Shield,
  AlertTriangle,
  Globe,
  ArrowRight,
  Scale,
  Eye,
  EyeOff,
  FileText,
  DollarSign,
  Users,
} from 'lucide-react'
import { StructuredData } from '@/components/seo/structured-data'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'
import { byPricing, FULL_PRO } from '@/lib/pricing-words'
import { BANNER_KB } from '@/lib/banner-size'

export const metadata: Metadata = {
  title: byPricing('CCPA Cookie Banner — Free California Privacy Compliance', 'CCPA Cookie Banner — Free, With a California Mode'),
  description: byPricing('Free CCPA-compliant cookie banner with "Do Not Sell My Info" built in. Meets CPRA requirements. Auto-detects California visitors. Works on any website. Set up in 5 minutes.', 'Free cookie banner with a CCPA mode and "Do Not Sell My Info" built in. Works on any website. Set up in 5 minutes.'),
  keywords: [
    'ccpa cookie banner',
    'ccpa compliant cookie banner',
    'california cookie banner',
    'ccpa cookie consent',
    'do not sell my information banner',
    'cpra cookie banner',
    'ccpa compliance tool',
    'california privacy cookie banner',
    'free ccpa cookie banner',
    'ccpa banner generator',
  ],
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: byPricing('CCPA Cookie Banner — Free California Privacy Compliance', 'CCPA Cookie Banner — Free, With a California Mode'),
    description: byPricing('Free CCPA-compliant cookie banner with "Do Not Sell My Info" built in. Auto-detects California visitors. Set up in 5 minutes.', 'Free cookie banner with a CCPA mode and "Do Not Sell My Info" built in. Set up in 5 minutes.'),
    type: 'website',
  },
  alternates: {
    canonical: 'https://www.cookie-banner.ca/ccpa-cookie-banner',
  },
}

const faqItems = [
  {
    question: "Do I need a CCPA cookie banner?",
    answer: 'If your business collects personal information from California residents and meets CCPA thresholds (annual gross revenue over $28,488,750 from January 1, 2027, buys/sells data of 100,000+ consumers, or derives 50%+ of revenue from selling personal information), you need a cookie banner with a "Do Not Sell My Personal Information" link.'
  },
  {
    question: "What is the difference between CCPA and CPRA?",
    answer: 'The CPRA (California Privacy Rights Act) amended and expanded the CCPA effective January 2023. It added the right to opt out of "sharing" personal information (not just selling), created the California Privacy Protection Agency, and introduced the concept of "sensitive personal information." Our cookie banner has a CCPA mode that covers the CPRA opt-out of sale and sharing.'
  },
  {
    question: "What are CCPA penalties for non-compliance?",
    answer: "From January 1, 2027, CCPA fines are capped at $2,849 per violation, and $8,547 per intentional violation or violation involving consumers known to be under 16 ($2,663 and $7,988 before). The California Attorney General and the California Privacy Protection Agency (CPPA) can enforce these penalties. Consumers can also sue under § 1798.150 over a qualifying data breach of certain personal information caused by a failure to keep reasonable security, with statutory damages of $114–$855 per consumer per incident from 2027 ($107–$799 before)."
  },
  {
    question: "Does the CCPA require opt-in or opt-out consent?",
    answer: 'Unlike GDPR which requires opt-in consent, CCPA uses an opt-out model. You can collect and use personal information by default, but must provide a clear "Do Not Sell or Share My Personal Information" mechanism. The exception is for minors: children under 13 require parental opt-in, and consumers aged 13-15 must opt in themselves.'
  },
  {
    question: "Can this cookie banner detect California visitors automatically?",
    answer: 'Yes, with geo rules (a Pro feature). The banner uses geolocation to spot visitors from California and shows CCPA options, including the "Do Not Sell or Share My Personal Information" link. Visitors from other regions see the mode you set for them (GDPR for the EU, PIPEDA for Canada, and so on).'
  },
  {
    question: "Is this CCPA cookie banner really free?",
    answer: byPricing('Yes, our free plan includes full CCPA compliance features including the "Do Not Sell" opt-out, cookie categorization, consent logging, and geolocation detection. No credit card required to get started.', 'Yes, the free plan has a CCPA mode with the "Do Not Sell" opt-out and cookie categories. Consent logs and location rules are on Pro and Business. No credit card required to get started.')
  },
]

const breadcrumbs = [
  { name: "Home", url: "https://www.cookie-banner.ca" },
  { name: "CCPA Cookie Banner", url: "https://www.cookie-banner.ca/ccpa-cookie-banner" },
]

export default function CCPACookieBannerPage() {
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
          title="CCPA Cookie Banner"
          title2={byPricing("California Privacy Compliance Made Easy", "For Your California Visitors")}
          description={`"Do Not Sell My Info" built in. Auto-detects California visitors. Free plan available. Set up in 5 minutes.`}
          emailCapture={true}
          useGeometricBackground={true}
        />

        {/* What CCPA Requires */}
        <section className="py-24 bg-muted/50">
          <div className="container mx-auto px-4">
            <div className="max-w-6xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  What the CCPA Requires for Cookie Banners
                </h2>
                <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
                  The California Consumer Privacy Act (CCPA) and its amendment CPRA have specific requirements for how websites handle cookies and personal data.
                </p>
              </div>

              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                <Card className="border-2">
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <EyeOff className="h-6 w-6 text-primary" />
                      </div>
                      <CardTitle className="text-lg">&quot;Do Not Sell&quot; Link</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      CCPA requires a clear &quot;Do Not Sell or Share My Personal Information&quot; link on your website. Our banner includes it.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <Eye className="h-6 w-6 text-primary" />
                      </div>
                      <CardTitle className="text-lg">Right to Know</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      Consumers can request what personal information you&apos;ve collected. Our banner clearly discloses cookie categories and their purposes.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <Scale className="h-6 w-6 text-primary" />
                      </div>
                      <CardTitle className="text-lg">Opt-Out Model</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      Unlike GDPR&apos;s opt-in model, CCPA allows default data collection with the right to opt out. Our banner handles both models by jurisdiction.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <Users className="h-6 w-6 text-primary" />
                      </div>
                      <CardTitle className="text-lg">Minors Protection</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      CCPA requires opt-in consent for consumers under 16 and parental consent for children under 13. Our banner supports age-gated consent flows.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <FileText className="h-6 w-6 text-primary" />
                      </div>
                      <CardTitle className="text-lg">Consent Records</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      You must maintain records of consumer consent and opt-out requests. Our tool logs every consent transaction with timestamps for audit trails.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <Shield className="h-6 w-6 text-primary" />
                      </div>
                      <CardTitle className="text-lg">Non-Discrimination</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      You cannot discriminate against consumers who exercise their CCPA rights. Our banner ensures equal access regardless of consent choice.
                    </p>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* CCPA vs GDPR */}
        <section className="py-24 bg-background">
          <div className="container mx-auto px-4">
            <div className="max-w-5xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  CCPA vs GDPR: Key Differences
                </h2>
                <p className="text-xl text-muted-foreground">
                  Our cookie banner has a mode for each, and Pro geo rules can pick one by visitor location
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b-2 border-border">
                      <th className="text-left py-4 px-6 font-bold text-foreground">Requirement</th>
                      <th className="text-center py-4 px-6 font-bold text-foreground">CCPA (California)</th>
                      <th className="text-center py-4 px-6 font-bold text-foreground">GDPR (EU)</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border">
                      <td className="py-4 px-6 font-medium text-foreground">Consent Model</td>
                      <td className="py-4 px-6 text-center">Opt-out</td>
                      <td className="py-4 px-6 text-center">Opt-in</td>
                    </tr>
                    <tr className="border-b border-border bg-muted/30">
                      <td className="py-4 px-6 font-medium text-foreground">Default Cookie Behavior</td>
                      <td className="py-4 px-6 text-center">Cookies allowed by default</td>
                      <td className="py-4 px-6 text-center">Cookies blocked until consent</td>
                    </tr>
                    <tr className="border-b border-border">
                      <td className="py-4 px-6 font-medium text-foreground">Required Link</td>
                      <td className="py-4 px-6 text-center">&quot;Do Not Sell or Share&quot;</td>
                      <td className="py-4 px-6 text-center">Cookie preferences panel</td>
                    </tr>
                    <tr className="border-b border-border bg-muted/30">
                      <td className="py-4 px-6 font-medium text-foreground">Fines</td>
                      <td className="py-4 px-6 text-center">$2,849–$8,547 per violation (from 2027)</td>
                      <td className="py-4 px-6 text-center">Up to 4% of global revenue</td>
                    </tr>
                    <tr className="border-b border-border">
                      <td className="py-4 px-6 font-medium text-foreground">Who It Applies To</td>
                      <td className="py-4 px-6 text-center">Businesses with CA consumers</td>
                      <td className="py-4 px-6 text-center">Anyone processing EU data</td>
                    </tr>
                    <tr className="border-b border-border bg-muted/30">
                      <td className="py-4 px-6 font-medium text-foreground">Revenue Threshold</td>
                      <td className="py-4 px-6 text-center">Over $28,488,750 annual revenue (from 2027)</td>
                      <td className="py-4 px-6 text-center">No threshold</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-8 p-6 bg-primary/5 border border-primary/20 rounded-lg text-center">
                <p className="text-lg font-medium text-foreground">
                  With geo rules (Pro), our cookie banner can switch between CCPA opt-out and GDPR opt-in based on your visitor&apos;s location.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Penalties Section */}
        <section className="py-24 bg-muted/50">
          <div className="container mx-auto px-4">
            <div className="max-w-5xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  CCPA Fines You Need to Avoid
                </h2>
                <p className="text-xl text-muted-foreground">
                  California enforces CCPA, and here&apos;s what a violation can cost
                </p>
              </div>

              <div className="grid md:grid-cols-3 gap-8">
                <Card className="border-2 border-destructive/30">
                  <CardHeader className="text-center">
                    <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
                      <DollarSign className="h-8 w-8 text-destructive" />
                    </div>
                    <CardTitle className="text-3xl font-bold text-destructive">$2,849</CardTitle>
                  </CardHeader>
                  <CardContent className="text-center">
                    <p className="font-medium text-foreground mb-2">Per Unintentional Violation (from Jan 1, 2027; was $2,663)</p>
                    <p className="text-sm text-muted-foreground">
                      Each missing &quot;Do Not Sell&quot; link, uncategorized cookie, or missing disclosure can be a separate violation.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2 border-destructive/30">
                  <CardHeader className="text-center">
                    <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
                      <AlertTriangle className="h-8 w-8 text-destructive" />
                    </div>
                    <CardTitle className="text-3xl font-bold text-destructive">$8,547</CardTitle>
                  </CardHeader>
                  <CardContent className="text-center">
                    <p className="font-medium text-foreground mb-2">Per Intentional Violation (from Jan 1, 2027; was $7,988)</p>
                    <p className="text-sm text-muted-foreground">
                      Knowingly failing to comply after being notified, or ignoring opt-out requests, triggers higher penalties.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2 border-destructive/30">
                  <CardHeader className="text-center">
                    <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Users className="h-8 w-8 text-destructive" />
                    </div>
                    <CardTitle className="text-3xl font-bold text-destructive">$114–$855</CardTitle>
                  </CardHeader>
                  <CardContent className="text-center">
                    <p className="font-medium text-foreground mb-2">Per Consumer (Data Breach, from Jan 1, 2027; was $107–$799)</p>
                    <p className="text-sm text-muted-foreground">
                      Consumers can sue under § 1798.150 over a qualifying data breach of certain personal information caused by a failure to keep reasonable security.
                    </p>
                  </CardContent>
                </Card>
              </div>

              <div className="mt-12 text-center">
                <p className="text-lg text-muted-foreground mb-6">
                  With our free cookie banner, the CCPA opt-out link takes about 5 minutes to set up.
                </p>
                <Link href="/auth/signup">
                  <Button size="lg" className="px-8">
                    Build my CCPA banner free
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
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
                  How Our CCPA Cookie Banner Works
                </h2>
                <p className="text-xl text-muted-foreground">
                  Set up a CCPA cookie banner in about 5 minutes, no coding needed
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
                      {byPricing('CCPA Compliance is Auto-Configured', 'CCPA mode sets the defaults')}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      Pick CCPA mode and the builder adds the &quot;Do Not Sell or Share My Personal Information&quot; opt-out link and sorts your cookies into essential, analytics and marketing. Consent logs are on {FULL_PRO}.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                      <span className="bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold">3</span>
                      Customize Your Banner Design
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      Match your banner to your brand with custom colors, positioning (13 options), logo upload, and animations. Preview changes in real-time with our visual builder.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                      <span className="bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold">4</span>
                      Add One Line of Code
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid md:grid-cols-2 gap-6">
                      <p className="text-muted-foreground">
                        Copy a single script tag into your site&apos;s &lt;head&gt; section. Works on WordPress, Shopify, Squarespace, Wix, or any custom site. No plugins or apps needed.
                      </p>
                      <div className="bg-card border rounded-lg p-4 font-mono text-sm overflow-x-auto">
                        <pre className="text-muted-foreground">{`<!-- CCPA Cookie Banner -->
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
                      <span className="bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold">5</span>
                      Auto-Detect &amp; Comply by Region
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      With geo rules (Pro), the banner can use CCPA opt-out for California, GDPR opt-in for the EU and PIPEDA for Canada, all from one banner.
                    </p>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Who Needs CCPA Compliance */}
        <section className="py-24 bg-muted/50">
          <div className="container mx-auto px-4">
            <div className="max-w-5xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  Does Your Business Need CCPA Compliance?
                </h2>
                <p className="text-xl text-muted-foreground">
                  CCPA applies to for-profit businesses that meet any one of these thresholds
                </p>
              </div>

              <div className="grid md:grid-cols-3 gap-8 mb-12">
                <Card className="border-2 text-center">
                  <CardContent className="pt-8 pb-6">
                    <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                      <DollarSign className="h-8 w-8 text-primary" />
                    </div>
                    <p className="text-3xl font-bold text-foreground mb-2">Over $28,488,750</p>
                    <p className="text-muted-foreground">Annual gross revenue (from Jan 1, 2027; was $26,625,000)</p>
                  </CardContent>
                </Card>

                <Card className="border-2 text-center">
                  <CardContent className="pt-8 pb-6">
                    <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Users className="h-8 w-8 text-primary" />
                    </div>
                    <p className="text-3xl font-bold text-foreground mb-2">100K+</p>
                    <p className="text-muted-foreground">Consumers&apos; data bought, sold, or shared</p>
                  </CardContent>
                </Card>

                <Card className="border-2 text-center">
                  <CardContent className="pt-8 pb-6">
                    <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Globe className="h-8 w-8 text-primary" />
                    </div>
                    <p className="text-3xl font-bold text-foreground mb-2">50%+</p>
                    <p className="text-muted-foreground">Revenue from selling personal information</p>
                  </CardContent>
                </Card>
              </div>

              <div className="p-6 bg-primary/5 border border-primary/20 rounded-lg">
                <p className="text-center text-muted-foreground">
                  <span className="font-medium text-foreground">Even if you don&apos;t meet these thresholds</span>, many businesses add an opt-out link anyway. The free plan costs nothing, and visitors can see how you handle their data.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Features for CCPA */}
        <section className="py-24 bg-background">
          <div className="container mx-auto px-4">
            <div className="max-w-6xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  CCPA Features Included Free
                </h2>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">&quot;Do Not Sell or Share&quot; Opt-Out</h3>
                        <p className="text-muted-foreground text-sm">{byPricing('Prominent opt-out link that meets CCPA requirements. Stops third-party cookies immediately on opt-out.', 'A clear opt-out link. Stops third-party cookies immediately on opt-out.')}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Geolocation Detection</h3>
                        <p className="text-muted-foreground text-sm">Auto-detects California visitors and shows CCPA-specific options. Other regions get GDPR, PIPEDA, etc.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Cookie Categorization</h3>
                        <p className="text-muted-foreground text-sm">Sorts cookies into essential, analytics and marketing, which helps with CCPA disclosures.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Consent Transaction Logging</h3>
                        <p className="text-muted-foreground text-sm">Each opt-out is logged with a timestamp and consent details. Available on {FULL_PRO}.</p>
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
                        <p className="text-muted-foreground text-sm">Sends Google Consent Mode V2 signals that follow the visitor's choice.</p>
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
                        <p className="text-muted-foreground text-sm">Facebook Pixel, Google Ads and other marketing scripts you add in the builder stay off until the consumer allows them.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Brand-Matched Design</h3>
                        <p className="text-muted-foreground text-sm">Set your colours, logo, placement and animation so the CCPA banner fits your site.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Small Script</h3>
                        <p className="text-muted-foreground text-sm">About {BANNER_KB} KB gzipped. It loads async, so it does not block HTML parsing.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Platform Support */}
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
                  CCPA Cookie Banner FAQ
                </h2>
                <p className="text-xl text-muted-foreground">
                  Common questions about CCPA cookie compliance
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
                    <CardTitle className="text-lg">CCPA Compliance Guide</CardTitle>
                    <p className="text-sm text-muted-foreground">Deep dive into CCPA/CPRA requirements</p>
                  </CardHeader>
                  <CardContent>
                    <Link href="/compliance/ccpa">
                      <Button variant="outline" className="w-full">
                        Read Guide <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <CardTitle className="text-lg">GDPR Cookie Banner</CardTitle>
                    <p className="text-sm text-muted-foreground">EU compliance for global businesses</p>
                  </CardHeader>
                  <CardContent>
                    <Link href="/compliance/gdpr">
                      <Button variant="outline" className="w-full">
                        Read Guide <ArrowRight className="ml-2 h-4 w-4" />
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
