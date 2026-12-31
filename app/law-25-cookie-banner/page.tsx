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
  Languages,
  FileText,
  DollarSign,
  Users,
  MapPin,
  Lock,
} from 'lucide-react'
import { StructuredData } from '@/components/seo/structured-data'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/default-og-image'
import { byPricing, FULL_PRO } from '@/lib/pricing-words'
import { BANNER_KB } from '@/lib/banner-size'

export const metadata: Metadata = {
  title: byPricing('Quebec Law 25 Cookie Banner: Free Bilingual Compliance (2027)', 'Quebec Law 25 Cookie Banner: Free and Bilingual (2027)'),
  description: byPricing('Need a Law 25 cookie banner? Get compliant in 5 minutes with free bilingual French/English consent. Blocks cookies until opt-in. Avoid $25M fines — no coding required.', 'Need a Law 25 cookie banner? Set up free bilingual French/English consent in 5 minutes. Blocks cookies until opt-in. No coding required.'),
  keywords: [
    'law 25 cookie banner',
    'quebec cookie banner',
    'loi 25 banniere cookie',
    'quebec privacy law cookie consent',
    'law 25 compliance',
    'quebec law 25 cookie consent website',
    'quebec law 25 cookie consent',
    'bilingual cookie banner',
    'law 25 cookie consent',
    'quebec privacy compliance',
    'loi 25 quebec',
  ],
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: byPricing('Quebec Law 25 Cookie Banner: Free Bilingual Compliance (2027)', 'Quebec Law 25 Cookie Banner: Free and Bilingual (2027)'),
    description: byPricing('Need a Law 25 cookie banner? Get compliant in 5 minutes with free bilingual French/English consent. Blocks cookies until opt-in. No coding required.', 'Need a Law 25 cookie banner? Set up free bilingual French/English consent in 5 minutes. Blocks cookies until opt-in. No coding required.'),
    type: 'website',
    url: 'https://www.cookie-banner.ca/law-25-cookie-banner',
  },
  alternates: {
    canonical: 'https://www.cookie-banner.ca/law-25-cookie-banner',
  },
}

const faqItems = [
  {
    question: "What is Quebec Law 25?",
    answer: "Quebec Law 25 (Loi 25), officially known as An Act to modernize legislative provisions as regards the protection of personal information, is Quebec's privacy law that came into full effect in September 2024. It requires businesses to get explicit consent before collecting personal information, publish a privacy policy, appoint a privacy officer, and ask for consent before using non-essential cookies. It is similar to GDPR but applies to Quebec."
  },
  {
    question: "Does Law 25 require a cookie banner?",
    answer: "Yes, if your site uses cookies or trackers that collect personal information. Law 25 expects you to tell people what you collect and why, and to get their explicit consent before non-essential cookies fire. A cookie banner is the usual way to do that."
  },
  {
    question: "Does my cookie banner need to be in French?",
    answer: "Yes. Quebec's Charter of the French Language (Bill 96) requires that commercial communications, including cookie banners, be available in French. Our cookie banner can show French and English, and a Pro geo rule shows French to Quebec visitors. The French version has to be at least as prominent as the English one."
  },
  {
    question: "What are the fines for Law 25 non-compliance?",
    answer: "Law 25 penalties can reach $25 million or 4% of worldwide turnover, whichever is greater. The Commission d'accès à l'information (CAI) du Québec enforces them. Smaller problems, like a missing consent mechanism, can also lead to enforcement."
  },
  {
    question: "How is Law 25 different from PIPEDA?",
    answer: "Law 25 is Quebec's provincial privacy law and is stricter than the federal PIPEDA in several ways: it requires explicit consent (not just implied), mandates a designated privacy officer, requires privacy impact assessments for certain data processing, and has higher maximum fines. Businesses operating in Quebec have to follow Law 25 as well as PIPEDA."
  },
  {
    question: "Does this cookie banner support French and English?",
    answer: "Yes. The banner comes with French translations for the consent text, cookie category descriptions and preference options. You can edit both language versions, and the Quebec geo rule (a Pro feature) shows French to Quebec visitors by default."
  },
  {
    question: "Who needs to comply with Law 25?",
    answer: "Any organization that collects, uses, or discloses personal information of Quebec residents must comply with Law 25 — no matter where the organization is based. That includes any business with Quebec visitors that uses cookies, analytics or marketing pixels."
  },
]

const breadcrumbs = [
  { name: "Home", url: "https://www.cookie-banner.ca" },
  { name: "Law 25 Cookie Banner", url: "https://www.cookie-banner.ca/law-25-cookie-banner" },
]

export default function Law25CookieBannerPage() {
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
            text: "Free plan, French and English",
          }}
          title="Law 25 Cookie Banner"
          title2={byPricing("Quebec Privacy Compliance Made Easy", "For Your Quebec Visitors")}
          description="French and English cookie consent for Loi 25. Start on the free plan. Setup takes about 5 minutes."
          emailCapture={true}
          useGeometricBackground={true}
        />

        {/* What is Law 25 */}
        <section className="py-24 bg-muted/50">
          <div className="container mx-auto px-4">
            <div className="max-w-5xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  What is Quebec Law 25 (Loi 25)?
                </h2>
                <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
                  Quebec&apos;s updated privacy law is the strictest in Canada, and it expects explicit cookie consent.
                </p>
              </div>

              <div className="prose prose-lg max-w-none text-muted-foreground mb-12">
                <p>
                  Law 25 (officially <em>An Act to modernize legislative provisions as regards the protection of personal information</em>) came into full effect in <strong>September 2024</strong>. It brings Quebec&apos;s privacy rules close to the EU&apos;s GDPR, which makes it one of the toughest privacy laws in North America.
                </p>
                <p>
                  For websites, this means you need <strong>explicit, informed consent</strong> before setting non-essential cookies — such as analytics (Google Analytics), advertising pixels (Facebook, Google Ads), and any other tracking that collects personal information from Quebec visitors.
                </p>
              </div>

              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                <Card className="border-2">
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <Lock className="h-6 w-6 text-primary" />
                      </div>
                      <CardTitle className="text-lg">Explicit Consent</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      Unlike PIPEDA&apos;s implied consent, Law 25 requires <strong>explicit, opt-in consent</strong> before any non-essential cookies are set. Scripts you add in our builder stay off until the visitor opts in.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <Languages className="h-6 w-6 text-primary" />
                      </div>
                      <CardTitle className="text-lg">Bilingual Requirement</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      Cookie banners must be available in French under Bill 96. With the Pro Quebec geo rule, Quebec visitors see <strong>French by default</strong> and can switch to English.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <Users className="h-6 w-6 text-primary" />
                      </div>
                      <CardTitle className="text-lg">Privacy Officer Required</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      Organizations must designate a person responsible for privacy protection. Consent logs ({FULL_PRO}) give your privacy officer a record of what visitors chose.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <FileText className="h-6 w-6 text-primary" />
                      </div>
                      <CardTitle className="text-lg">Granular Consent</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      Users must be able to consent to specific purposes separately, not only through &quot;accept all.&quot; The banner has separate controls for essential, analytics and marketing cookies.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <Shield className="h-6 w-6 text-primary" />
                      </div>
                      <CardTitle className="text-lg">Right to Withdraw</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      Visitors must be able to withdraw consent as easily as they gave it. Our banner includes a persistent preferences button so users can change their choices at any time.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <Scale className="h-6 w-6 text-primary" />
                      </div>
                      <CardTitle className="text-lg">Privacy Impact Assessment</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      Law 25 requires privacy impact assessments for certain data processing activities. Our cookie categories and consent logs give you records to work from.
                    </p>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Law 25 vs PIPEDA vs GDPR */}
        <section className="py-24 bg-background">
          <div className="container mx-auto px-4">
            <div className="max-w-5xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  Law 25 vs PIPEDA vs GDPR
                </h2>
                <p className="text-xl text-muted-foreground">
                  Here is how the three laws compare, and which banner mode matches each one
                </p>
                <p className="mt-4 text-muted-foreground">
                  A proposed federal law, Bill C-36, would replace PIPEDA&apos;s privacy rules but not Law 25.{' '}
                  <Link href="/blog/bill-c-36-canada-privacy-law-cookie-banners" className="text-foreground underline underline-offset-4">Read about Bill C-36</Link>
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b-2 border-border">
                      <th className="text-left py-4 px-4 font-bold text-foreground">Requirement</th>
                      <th className="text-center py-4 px-4 font-bold text-foreground">Law 25 (Quebec)</th>
                      <th className="text-center py-4 px-4 font-bold text-foreground">PIPEDA (Federal)</th>
                      <th className="text-center py-4 px-4 font-bold text-foreground">GDPR (EU)</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border">
                      <td className="py-4 px-4 font-medium text-foreground">Consent Type</td>
                      <td className="py-4 px-4 text-center">Explicit opt-in</td>
                      <td className="py-4 px-4 text-center">Implied or explicit</td>
                      <td className="py-4 px-4 text-center">Explicit opt-in</td>
                    </tr>
                    <tr className="border-b border-border bg-muted/30">
                      <td className="py-4 px-4 font-medium text-foreground">Language Requirement</td>
                      <td className="py-4 px-4 text-center font-medium text-foreground">French required</td>
                      <td className="py-4 px-4 text-center">English or French</td>
                      <td className="py-4 px-4 text-center">Local language</td>
                    </tr>
                    <tr className="border-b border-border">
                      <td className="py-4 px-4 font-medium text-foreground">Privacy Officer</td>
                      <td className="py-4 px-4 text-center">Mandatory</td>
                      <td className="py-4 px-4 text-center">Not required</td>
                      <td className="py-4 px-4 text-center">DPO required (some)</td>
                    </tr>
                    <tr className="border-b border-border bg-muted/30">
                      <td className="py-4 px-4 font-medium text-foreground">Maximum Fines</td>
                      <td className="py-4 px-4 text-center font-medium text-foreground">$25M or 4% revenue</td>
                      <td className="py-4 px-4 text-center">$100K per violation</td>
                      <td className="py-4 px-4 text-center">4% global revenue</td>
                    </tr>
                    <tr className="border-b border-border">
                      <td className="py-4 px-4 font-medium text-foreground">Privacy Impact Assessment</td>
                      <td className="py-4 px-4 text-center">Required</td>
                      <td className="py-4 px-4 text-center">Recommended</td>
                      <td className="py-4 px-4 text-center">Required (DPIA)</td>
                    </tr>
                    <tr className="border-b border-border bg-muted/30">
                      <td className="py-4 px-4 font-medium text-foreground">Breach Notification</td>
                      <td className="py-4 px-4 text-center">Mandatory (CAI)</td>
                      <td className="py-4 px-4 text-center">Mandatory (OPC)</td>
                      <td className="py-4 px-4 text-center">72 hours (DPA)</td>
                    </tr>
                    <tr className="border-b border-border">
                      <td className="py-4 px-4 font-medium text-foreground">Enforcer</td>
                      <td className="py-4 px-4 text-center">CAI du Québec</td>
                      <td className="py-4 px-4 text-center">OPC Canada</td>
                      <td className="py-4 px-4 text-center">National DPAs</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-8 p-6 bg-primary/5 border border-primary/20 rounded-lg text-center">
                <p className="text-lg font-medium text-foreground">
                  Quebec businesses must comply with <strong>both</strong> Law 25 and PIPEDA. Our builder has modes for Canada, the EU and California, plus a custom mode, so one install can follow the rules for each region.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Bilingual Section */}
        <section className="py-24 bg-muted/50">
          <div className="container mx-auto px-4">
            <div className="max-w-5xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  Bilingual French and English Support
                </h2>
                <p className="text-xl text-muted-foreground">
                  French and English cookie consent, written with Bill 96 language rules in mind
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-8">
                <Card className="border-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                      <span className="text-2xl">🇫🇷</span>
                      Version française
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-card border rounded-lg p-5 space-y-3">
                      <p className="font-semibold text-foreground text-sm">Nous utilisons des cookies</p>
                      <p className="text-muted-foreground text-xs">
                        Ce site utilise des cookies pour améliorer votre expérience. Vous pouvez choisir les catégories de cookies que vous souhaitez autoriser.
                      </p>
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Cookies essentiels</span>
                          <span className="text-primary font-medium">Toujours actif</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Cookies analytiques</span>
                          <span className="text-muted-foreground">Optionnel</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Cookies marketing</span>
                          <span className="text-muted-foreground">Optionnel</span>
                        </div>
                      </div>
                      <div className="flex gap-2 pt-2">
                        <div className="h-8 flex-1 rounded bg-primary/20 border border-primary/30 flex items-center justify-center text-xs text-primary font-medium">Tout accepter</div>
                        <div className="h-8 flex-1 rounded bg-muted border border-border flex items-center justify-center text-xs text-muted-foreground">Personnaliser</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                      <span className="text-2xl">🇬🇧</span>
                      English Version
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-card border rounded-lg p-5 space-y-3">
                      <p className="font-semibold text-foreground text-sm">We use cookies</p>
                      <p className="text-muted-foreground text-xs">
                        This site uses cookies to improve your experience. You can choose which cookie categories you would like to allow.
                      </p>
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Essential cookies</span>
                          <span className="text-primary font-medium">Always active</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Analytics cookies</span>
                          <span className="text-muted-foreground">Optional</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Marketing cookies</span>
                          <span className="text-muted-foreground">Optional</span>
                        </div>
                      </div>
                      <div className="flex gap-2 pt-2">
                        <div className="h-8 flex-1 rounded bg-primary/20 border border-primary/30 flex items-center justify-center text-xs text-primary font-medium">Accept All</div>
                        <div className="h-8 flex-1 rounded bg-muted border border-border flex items-center justify-center text-xs text-muted-foreground">Customize</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="mt-8 grid md:grid-cols-3 gap-6">
                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Quebec Visitors Get French</h3>
                        <p className="text-muted-foreground text-sm">The Quebec geo rule (Pro) shows French by default to Quebec visitors and English to everyone else.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Custom Translations</h3>
                        <p className="text-muted-foreground text-sm">Edit the French and English text separately in the builder.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Bill 96 Language Rules</h3>
                        <p className="text-muted-foreground text-sm">The French version is shown at least as prominently as the English one.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Penalties Section */}
        <section className="py-24 bg-background">
          <div className="container mx-auto px-4">
            <div className="max-w-5xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  Law 25 Fines Are Among the Highest in Canada
                </h2>
                <p className="text-xl text-muted-foreground">
                  Quebec&apos;s CAI enforces Law 25, and the fines are large
                </p>
              </div>

              <div className="grid md:grid-cols-3 gap-8">
                <Card className="border-2 border-destructive/30">
                  <CardHeader className="text-center">
                    <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
                      <DollarSign className="h-8 w-8 text-destructive" />
                    </div>
                    <CardTitle className="text-3xl font-bold text-destructive">$25M</CardTitle>
                  </CardHeader>
                  <CardContent className="text-center">
                    <p className="font-medium text-foreground mb-2">Maximum Fine</p>
                    <p className="text-sm text-muted-foreground">
                      Or 4% of worldwide turnover, whichever is greater. That is close to GDPR-level penalties.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2 border-destructive/30">
                  <CardHeader className="text-center">
                    <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
                      <AlertTriangle className="h-8 w-8 text-destructive" />
                    </div>
                    <CardTitle className="text-3xl font-bold text-destructive">$10M</CardTitle>
                  </CardHeader>
                  <CardContent className="text-center">
                    <p className="font-medium text-foreground mb-2">Administrative Penalties</p>
                    <p className="text-sm text-muted-foreground">
                      Or 2% of worldwide turnover for administrative monetary penalties imposed by the CAI.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2 border-destructive/30">
                  <CardHeader className="text-center">
                    <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Users className="h-8 w-8 text-destructive" />
                    </div>
                    <CardTitle className="text-3xl font-bold text-destructive">Private Right</CardTitle>
                  </CardHeader>
                  <CardContent className="text-center">
                    <p className="font-medium text-foreground mb-2">Individual Lawsuits</p>
                    <p className="text-sm text-muted-foreground">
                      Individuals can sue for damages resulting from privacy violations, including punitive damages for intentional breaches.
                    </p>
                  </CardContent>
                </Card>
              </div>

              <div className="mt-12 text-center">
                <p className="text-lg text-muted-foreground mb-6">
                  Our free cookie banner covers the cookie consent part of Law 25 in about 5 minutes.
                </p>
                <Link href="/auth/signup">
                  <Button size="lg" className="px-8">
                    Build my Law 25 banner free
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="py-24 bg-muted/50">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  How Our Law 25 Cookie Banner Works
                </h2>
                <p className="text-xl text-muted-foreground">
                  Set up a Law 25 cookie banner in about 5 minutes, no coding needed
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
                      We scan your site to detect existing cookies, tracking scripts, and branding. Cookies, tracking scripts and branding are picked up for you, so you can see which scripts need consent under Law 25.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                      <span className="bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold">2</span>
                      Law 25 Settings Come Pre-Set
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      Pick Law 25 mode and the builder turns on explicit opt-in consent, sets up cookie categories and adds French and English text. Consent logs are available on {FULL_PRO}.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                      <span className="bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold">3</span>
                      Customize Design &amp; Language
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      Set your colours, placement and logo. Edit the French and English text separately. The preview updates as you type.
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
                        Copy one script tag into your site&apos;s &lt;head&gt; section. It works on WordPress, Shopify, Squarespace, Wix or any custom site.
                      </p>
                      <div className="bg-card border rounded-lg p-4 font-mono text-sm overflow-x-auto">
                        <pre className="text-muted-foreground">{`<!-- Law 25 Cookie Banner -->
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
                      Auto-Detect Quebec Visitors
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      With geo rules (Pro), Quebec visitors see the French version with Law 25 opt-in consent. Visitors from Ontario get PIPEDA settings and EU visitors get GDPR settings, all from one banner.
                    </p>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Who Needs Law 25 Compliance */}
        <section className="py-24 bg-background">
          <div className="container mx-auto px-4">
            <div className="max-w-5xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  Who Needs Law 25 Compliance?
                </h2>
                <p className="text-xl text-muted-foreground">
                  If you have Quebec visitors, Law 25 probably applies to you
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <MapPin className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Quebec-Based Businesses</h3>
                        <p className="text-muted-foreground text-sm">Any business operating in Quebec that collects personal information through their website.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <Globe className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Businesses With Quebec Customers</h3>
                        <p className="text-muted-foreground text-sm">Any company, Canadian or not, whose website is visited by Quebec residents.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <Users className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">E-commerce Sites Shipping to Quebec</h3>
                        <p className="text-muted-foreground text-sm">Online stores that sell to Quebec customers and use tracking pixels, analytics, or marketing cookies.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <Shield className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">SaaS &amp; Digital Services</h3>
                        <p className="text-muted-foreground text-sm">Software companies with Quebec users who collect data through analytics, support tools, or user tracking.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="mt-8 p-6 bg-primary/5 border border-primary/20 rounded-lg">
                <p className="text-center text-muted-foreground">
                  <span className="font-medium text-foreground">Quebec has 8.9 million residents</span>. If your website is open to visitors in Canada, you almost certainly have Quebec visitors. The free plan is a low-cost way to start.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="py-24 bg-muted/50">
          <div className="container mx-auto px-4">
            <div className="max-w-6xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  Law 25 Features Included Free
                </h2>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Explicit Opt-In Consent</h3>
                        <p className="text-muted-foreground text-sm">Scripts you add in the builder stay off until the visitor opts in. That is the core Law 25 requirement.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Bilingual French/English</h3>
                        <p className="text-muted-foreground text-sm">French translations for all banner text, shown to Quebec visitors with the Pro geo rule.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Granular Cookie Categories</h3>
                        <p className="text-muted-foreground text-sm">Separate consent for essential, analytics and marketing cookies, since Law 25 asks for consent by purpose.</p>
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
                        <p className="text-muted-foreground text-sm">Each consent choice is logged with a timestamp. Available on {FULL_PRO}.</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-foreground mb-1">Withdrawal Mechanism</h3>
                        <p className="text-muted-foreground text-sm">A preferences button stays on the page so visitors can change their choice at any time.</p>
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
                        <p className="text-muted-foreground text-sm">Sends Google&apos;s consent signals, starting denied until the visitor chooses.</p>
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
                        <p className="text-muted-foreground text-sm">Set your colours, logo, placement and animation so the banner fits your site.</p>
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
        <section className="py-24 bg-background">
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
        <section className="py-24 bg-muted/50">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto">
              <div className="text-center mb-16">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                  Law 25 Cookie Banner FAQ
                </h2>
                <p className="text-xl text-muted-foreground">
                  Common questions about Quebec Law 25 and cookie consent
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
        <section className="py-24 bg-background">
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
                    <CardTitle className="text-lg">PIPEDA Compliance Guide</CardTitle>
                    <p className="text-sm text-muted-foreground">Federal Canadian privacy law requirements</p>
                  </CardHeader>
                  <CardContent>
                    <Link href="/compliance/pipeda">
                      <Button variant="outline" className="w-full">
                        Read Guide <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardHeader>
                    <CardTitle className="text-lg">CCPA Cookie Banner</CardTitle>
                    <p className="text-sm text-muted-foreground">California privacy compliance</p>
                  </CardHeader>
                  <CardContent>
                    <Link href="/ccpa-cookie-banner">
                      <Button variant="outline" className="w-full">
                        View Page <ArrowRight className="ml-2 h-4 w-4" />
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
