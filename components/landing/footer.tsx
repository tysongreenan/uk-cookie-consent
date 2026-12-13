import Link from 'next/link'

export function Footer() {
  return (
    <footer className="border-t border-border bg-background text-foreground">
      <div className="mx-auto max-w-[1040px] px-5 py-16 md:px-8">
        {/* Logo Section */}
        <div className="mb-12 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-10">
          <Link href="/" className="inline-block">
            <img
              src="/logos/logo.svg"
              alt="Cookie Banner Generator"
              width="120"
              height="32"
              className="h-7 w-auto"
            />
          </Link>
          <Link
            href="/status"
            className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" aria-hidden="true" />
            System status
          </Link>
        </div>

        {/* Main Navigation */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-8">
          {/* Product & Tools */}
          <div>
            <h3 className="mb-4 text-sm font-normal text-muted-foreground">Product & Tools</h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/dashboard" rel="nofollow" className="text-foreground/85 transition-colors hover:text-primary">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/dashboard/builder" rel="nofollow" className="text-foreground/85 transition-colors hover:text-primary">
                  Banner Builder
                </Link>
              </li>
              <li>
                <Link href="/dashboard/analytics" rel="nofollow" className="text-foreground/85 transition-colors hover:text-primary">
                  Analytics
                </Link>
              </li>
              <li>
                <Link href="/dashboard/integrations" rel="nofollow" className="text-foreground/85 transition-colors hover:text-primary">
                  Integrations
                </Link>
              </li>
              <li>
                <Link href="/features" className="text-foreground/85 transition-colors hover:text-primary">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/tools" className="text-foreground/85 transition-colors hover:text-primary">
                  Free Tools
                </Link>
              </li>
              <li>
                <Link href="/tools/cookie-scanner" className="text-foreground/85 transition-colors hover:text-primary">
                  Cookie Scanner
                </Link>
              </li>
              <li>
                <Link href="/tools/privacy-policy" className="text-foreground/85 transition-colors hover:text-primary">
                  Privacy Policy Generator
                </Link>
              </li>
              <li>
                <Link href="/demo" rel="nofollow" className="text-foreground/85 transition-colors hover:text-primary">
                  Live Demo
                </Link>
              </li>
            </ul>
          </div>

          {/* Compliance & Legal */}
          <div>
            <h3 className="mb-4 text-sm font-normal text-muted-foreground">Compliance & Legal</h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/compliance" className="text-foreground/85 transition-colors hover:text-primary">
                  Compliance Overview
                </Link>
              </li>
              <li>
                <Link href="/compliance/gdpr" className="text-foreground/85 transition-colors hover:text-primary">
                  GDPR Compliance
                </Link>
              </li>
              <li>
                <Link href="/compliance/pipeda" className="text-foreground/85 transition-colors hover:text-primary">
                  PIPEDA Compliance
                </Link>
              </li>
              <li>
                <Link href="/compliance/ccpa" className="text-foreground/85 transition-colors hover:text-primary">
                  CCPA Compliance
                </Link>
              </li>
              <li>
                <Link href="/locations/canada" className="text-foreground/85 transition-colors hover:text-primary">
                  Canada Privacy Laws
                </Link>
              </li>
              <li>
                <Link href="/locations/eu" className="text-foreground/85 transition-colors hover:text-primary">
                  EU Privacy Laws
                </Link>
              </li>
              <li>
                <Link href="/locations/us" className="text-foreground/85 transition-colors hover:text-primary">
                  US Privacy Laws
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="text-foreground/85 transition-colors hover:text-primary">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-foreground/85 transition-colors hover:text-primary">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>

          {/* Integrations */}
          <div>
            <h3 className="mb-4 text-sm font-normal text-muted-foreground">Integrations</h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/integrations" className="text-foreground/85 transition-colors hover:text-primary">
                  All Platforms
                </Link>
              </li>
              <li>
                <Link href="/integrations/wordpress" className="text-foreground/85 transition-colors hover:text-primary">
                  WordPress
                </Link>
              </li>
              <li>
                <Link href="/integrations/shopify" className="text-foreground/85 transition-colors hover:text-primary">
                  Shopify
                </Link>
              </li>
              <li>
                <Link href="/integrations/squarespace" className="text-foreground/85 transition-colors hover:text-primary">
                  Squarespace
                </Link>
              </li>
              <li>
                <Link href="/integrations/wix" className="text-foreground/85 transition-colors hover:text-primary">
                  Wix
                </Link>
              </li>
              <li>
                <Link href="/integrations/react" className="text-foreground/85 transition-colors hover:text-primary">
                  React
                </Link>
              </li>
              <li>
                <Link href="/integrations/google-tag-manager" className="text-foreground/85 transition-colors hover:text-primary">
                  Google Tag Manager
                </Link>
              </li>
              <li>
                <Link href="/integrations/ai" className="text-foreground/85 transition-colors hover:text-primary">
                  Set up with AI
                </Link>
              </li>
            </ul>
          </div>

          {/* Solutions */}
          <div>
            <h3 className="mb-4 text-sm font-normal text-muted-foreground">Solutions</h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/solutions/ecommerce" className="text-foreground/85 transition-colors hover:text-primary">
                  E-commerce
                </Link>
              </li>
              <li>
                <Link href="/solutions/saas" className="text-foreground/85 transition-colors hover:text-primary">
                  SaaS Platforms
                </Link>
              </li>
              <li>
                <Link href="/solutions/healthcare" className="text-foreground/85 transition-colors hover:text-primary">
                  Healthcare
                </Link>
              </li>
              <li>
                <Link href="/solutions/finance" className="text-foreground/85 transition-colors hover:text-primary">
                  Finance
                </Link>
              </li>
              <li>
                <Link href="/solutions/education" className="text-foreground/85 transition-colors hover:text-primary">
                  Education
                </Link>
              </li>
              <li>
                <Link href="/compare/cookiebot-alternative" className="text-foreground/85 transition-colors hover:text-primary">
                  Cookiebot Alternative
                </Link>
              </li>
            </ul>
          </div>

          {/* Company & Support */}
          <div>
            <h3 className="mb-4 text-sm font-normal text-muted-foreground">Company & Support</h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/about" className="text-foreground/85 transition-colors hover:text-primary">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/blog" className="text-foreground/85 transition-colors hover:text-primary">
                  Blog
                </Link>
              </li>
              <li>
                <Link href="/help" className="text-foreground/85 transition-colors hover:text-primary">
                  Help Center
                </Link>
              </li>
              <li>
                <Link href="/docs" className="text-foreground/85 transition-colors hover:text-primary">
                  Documentation
                </Link>
              </li>
              <li>
                <Link href="/support" className="text-foreground/85 transition-colors hover:text-primary">
                  Support
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="text-foreground/85 transition-colors hover:text-primary">
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/roadmap" className="text-foreground/85 transition-colors hover:text-primary">
                  Roadmap
                </Link>
              </li>
              <li>
                <Link href="/upgrade" rel="nofollow" className="text-foreground/85 transition-colors hover:text-primary">
                  Upgrade
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Separator */}
        <div className="mb-8">
          <div className="h-px bg-border"></div>
        </div>

        {/* Bottom Section */}
        
        <div className="flex flex-col md:flex-row justify-between items-center">
          <div className="mb-4 md:mb-0">
            <p className="text-sm text-muted-foreground">
              © {new Date().getFullYear()} Cookie Banner Generator. Made with ❤️ in Canada.
            </p>
            <div className="mt-2 flex items-center space-x-2">
              <span className="text-xs text-muted-foreground">Your Privacy Choices</span>
              <div className="flex items-center space-x-1">
                <div className="w-4 h-4 bg-muted rounded-sm flex items-center justify-center">
                  <span className="text-foreground text-xs">✓</span>
                </div>
                <span className="text-xs text-muted-foreground">✓</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
            <Link href="/sitemap.xml" className="hover:text-foreground transition-colors">Sitemap</Link>
            <span>|</span>
            <Link href="/privacy-policy" className="hover:text-foreground transition-colors">Privacy Policy</Link>
            <span>|</span>
            <Link href="/terms" className="hover:text-foreground transition-colors">Terms of Use</Link>
            <span>|</span>
            <Link href="/support" className="hover:text-foreground transition-colors">Accessibility</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
