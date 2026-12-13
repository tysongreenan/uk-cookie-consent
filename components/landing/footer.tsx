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
              className="h-7 w-auto dark:hidden"
            />
            <img
              src="/logos/logo-dark.svg"
              alt="Cookie Banner Generator"
              width="120"
              height="32"
              className="hidden h-7 w-auto dark:block"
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
            <h3 className="mb-4 text-sm font-semibold text-foreground">Product & Tools</h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/dashboard" rel="nofollow" className="text-muted-foreground transition-colors hover:text-foreground">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/dashboard/builder" rel="nofollow" className="text-muted-foreground transition-colors hover:text-foreground">
                  Banner Builder
                </Link>
              </li>
              <li>
                <Link href="/dashboard/analytics" rel="nofollow" className="text-muted-foreground transition-colors hover:text-foreground">
                  Analytics
                </Link>
              </li>
              <li>
                <Link href="/dashboard/integrations" rel="nofollow" className="text-muted-foreground transition-colors hover:text-foreground">
                  Integrations
                </Link>
              </li>
              <li>
                <Link href="/features" className="text-muted-foreground transition-colors hover:text-foreground">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/tools" className="text-muted-foreground transition-colors hover:text-foreground">
                  Free Tools
                </Link>
              </li>
              <li>
                <Link href="/tools/cookie-scanner" className="text-muted-foreground transition-colors hover:text-foreground">
                  Cookie Scanner
                </Link>
              </li>
              <li>
                <Link href="/tools/privacy-policy" className="text-muted-foreground transition-colors hover:text-foreground">
                  Privacy Policy Generator
                </Link>
              </li>
              <li>
                <Link href="/demo" rel="nofollow" className="text-muted-foreground transition-colors hover:text-foreground">
                  Live Demo
                </Link>
              </li>
            </ul>
          </div>

          {/* Compliance & Legal */}
          <div>
            <h3 className="mb-4 text-sm font-semibold text-foreground">Compliance & Legal</h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/compliance" className="text-muted-foreground transition-colors hover:text-foreground">
                  Compliance Overview
                </Link>
              </li>
              <li>
                <Link href="/compliance/gdpr" className="text-muted-foreground transition-colors hover:text-foreground">
                  GDPR Compliance
                </Link>
              </li>
              <li>
                <Link href="/compliance/pipeda" className="text-muted-foreground transition-colors hover:text-foreground">
                  PIPEDA Compliance
                </Link>
              </li>
              <li>
                <Link href="/compliance/ccpa" className="text-muted-foreground transition-colors hover:text-foreground">
                  CCPA Compliance
                </Link>
              </li>
              <li>
                <Link href="/locations/canada" className="text-muted-foreground transition-colors hover:text-foreground">
                  Canada Privacy Laws
                </Link>
              </li>
              <li>
                <Link href="/locations/eu" className="text-muted-foreground transition-colors hover:text-foreground">
                  EU Privacy Laws
                </Link>
              </li>
              <li>
                <Link href="/locations/us" className="text-muted-foreground transition-colors hover:text-foreground">
                  US Privacy Laws
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="text-muted-foreground transition-colors hover:text-foreground">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-muted-foreground transition-colors hover:text-foreground">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>

          {/* Integrations */}
          <div>
            <h3 className="mb-4 text-sm font-semibold text-foreground">Integrations</h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/integrations" className="text-muted-foreground transition-colors hover:text-foreground">
                  All Platforms
                </Link>
              </li>
              <li>
                <Link href="/integrations/wordpress" className="text-muted-foreground transition-colors hover:text-foreground">
                  WordPress
                </Link>
              </li>
              <li>
                <Link href="/integrations/shopify" className="text-muted-foreground transition-colors hover:text-foreground">
                  Shopify
                </Link>
              </li>
              <li>
                <Link href="/integrations/squarespace" className="text-muted-foreground transition-colors hover:text-foreground">
                  Squarespace
                </Link>
              </li>
              <li>
                <Link href="/integrations/wix" className="text-muted-foreground transition-colors hover:text-foreground">
                  Wix
                </Link>
              </li>
              <li>
                <Link href="/integrations/react" className="text-muted-foreground transition-colors hover:text-foreground">
                  React
                </Link>
              </li>
              <li>
                <Link href="/integrations/google-tag-manager" className="text-muted-foreground transition-colors hover:text-foreground">
                  Google Tag Manager
                </Link>
              </li>
              <li>
                <Link href="/integrations/ai" className="text-muted-foreground transition-colors hover:text-foreground">
                  Set up with AI
                </Link>
              </li>
            </ul>
          </div>

          {/* Solutions */}
          <div>
            <h3 className="mb-4 text-sm font-semibold text-foreground">Solutions</h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/solutions/ecommerce" className="text-muted-foreground transition-colors hover:text-foreground">
                  E-commerce
                </Link>
              </li>
              <li>
                <Link href="/solutions/saas" className="text-muted-foreground transition-colors hover:text-foreground">
                  SaaS Platforms
                </Link>
              </li>
              <li>
                <Link href="/solutions/healthcare" className="text-muted-foreground transition-colors hover:text-foreground">
                  Healthcare
                </Link>
              </li>
              <li>
                <Link href="/solutions/finance" className="text-muted-foreground transition-colors hover:text-foreground">
                  Finance
                </Link>
              </li>
              <li>
                <Link href="/solutions/education" className="text-muted-foreground transition-colors hover:text-foreground">
                  Education
                </Link>
              </li>
              <li>
                <Link href="/compare/cookiebot-alternative" className="text-muted-foreground transition-colors hover:text-foreground">
                  Cookiebot Alternative
                </Link>
              </li>
            </ul>
          </div>

          {/* Company & Support */}
          <div>
            <h3 className="mb-4 text-sm font-semibold text-foreground">Company & Support</h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/about" className="text-muted-foreground transition-colors hover:text-foreground">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/blog" className="text-muted-foreground transition-colors hover:text-foreground">
                  Blog
                </Link>
              </li>
              <li>
                <Link href="/help" className="text-muted-foreground transition-colors hover:text-foreground">
                  Help Center
                </Link>
              </li>
              <li>
                <Link href="/docs" className="text-muted-foreground transition-colors hover:text-foreground">
                  Documentation
                </Link>
              </li>
              <li>
                <Link href="/support" className="text-muted-foreground transition-colors hover:text-foreground">
                  Support
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="text-muted-foreground transition-colors hover:text-foreground">
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/roadmap" className="text-muted-foreground transition-colors hover:text-foreground">
                  Roadmap
                </Link>
              </li>
              <li>
                <Link href="/upgrade" rel="nofollow" className="text-muted-foreground transition-colors hover:text-foreground">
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
