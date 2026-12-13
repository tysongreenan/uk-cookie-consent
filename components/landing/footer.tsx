import Link from 'next/link'

export function Footer() {
  return (
    <footer className="dark border-t border-white/15 bg-navy text-white">
      <div className="mx-auto max-w-[1312px] px-5 py-16 md:px-8">
        {/* Logo Section */}
        <div className="mb-8">
          <Link href="/" className="inline-block">
            <img
              src="/logos/logo-dark.svg"
              alt="Cookie Banner Generator"
              width="120"
              height="32"
              className="h-8 w-auto"
            />
          </Link>
          <div className="mt-8 h-px bg-white/15"></div>
        </div>

        {/* Main Navigation */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-8">
          {/* Product & Tools */}
          <div>
            <h3 className="mb-5 font-mono text-xs font-medium uppercase text-sky">Product & Tools</h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/dashboard" rel="nofollow" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/dashboard/builder" rel="nofollow" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Banner Builder
                </Link>
              </li>
              <li>
                <Link href="/dashboard/analytics" rel="nofollow" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Analytics
                </Link>
              </li>
              <li>
                <Link href="/dashboard/integrations" rel="nofollow" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Integrations
                </Link>
              </li>
              <li>
                <Link href="/features" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/tools" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Free Tools
                </Link>
              </li>
              <li>
                <Link href="/tools/cookie-scanner" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Cookie Scanner
                </Link>
              </li>
              <li>
                <Link href="/tools/privacy-policy" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Privacy Policy Generator
                </Link>
              </li>
              <li>
                <Link href="/demo" rel="nofollow" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Live Demo
                </Link>
              </li>
            </ul>
          </div>

          {/* Compliance & Legal */}
          <div>
            <h3 className="mb-5 font-mono text-xs font-medium uppercase text-sky">Compliance & Legal</h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/compliance" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Compliance Overview
                </Link>
              </li>
              <li>
                <Link href="/compliance/gdpr" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  GDPR Compliance
                </Link>
              </li>
              <li>
                <Link href="/compliance/pipeda" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  PIPEDA Compliance
                </Link>
              </li>
              <li>
                <Link href="/compliance/ccpa" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  CCPA Compliance
                </Link>
              </li>
              <li>
                <Link href="/locations/canada" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Canada Privacy Laws
                </Link>
              </li>
              <li>
                <Link href="/locations/eu" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  EU Privacy Laws
                </Link>
              </li>
              <li>
                <Link href="/locations/us" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  US Privacy Laws
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>

          {/* Integrations */}
          <div>
            <h3 className="mb-5 font-mono text-xs font-medium uppercase text-sky">Integrations</h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/integrations" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  All Platforms
                </Link>
              </li>
              <li>
                <Link href="/integrations/wordpress" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  WordPress
                </Link>
              </li>
              <li>
                <Link href="/integrations/shopify" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Shopify
                </Link>
              </li>
              <li>
                <Link href="/integrations/squarespace" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Squarespace
                </Link>
              </li>
              <li>
                <Link href="/integrations/wix" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Wix
                </Link>
              </li>
              <li>
                <Link href="/integrations/react" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  React
                </Link>
              </li>
              <li>
                <Link href="/integrations/google-tag-manager" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Google Tag Manager
                </Link>
              </li>
              <li>
                <Link href="/integrations/ai" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Set up with AI
                </Link>
              </li>
            </ul>
          </div>

          {/* Solutions */}
          <div>
            <h3 className="mb-5 font-mono text-xs font-medium uppercase text-sky">Solutions</h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/solutions/ecommerce" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  E-commerce
                </Link>
              </li>
              <li>
                <Link href="/solutions/saas" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  SaaS Platforms
                </Link>
              </li>
              <li>
                <Link href="/solutions/healthcare" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Healthcare
                </Link>
              </li>
              <li>
                <Link href="/solutions/finance" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Finance
                </Link>
              </li>
              <li>
                <Link href="/solutions/education" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Education
                </Link>
              </li>
              <li>
                <Link href="/compare/cookiebot-alternative" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Cookiebot Alternative
                </Link>
              </li>
            </ul>
          </div>

          {/* Company & Support */}
          <div>
            <h3 className="mb-5 font-mono text-xs font-medium uppercase text-sky">Company & Support</h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link href="/about" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/blog" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Blog
                </Link>
              </li>
              <li>
                <Link href="/help" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Help Center
                </Link>
              </li>
              <li>
                <Link href="/docs" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Documentation
                </Link>
              </li>
              <li>
                <Link href="/support" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Support
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/roadmap" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Roadmap
                </Link>
              </li>
              <li>
                <Link href="/upgrade" rel="nofollow" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
                  Upgrade
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Separator */}
        <div className="mb-8">
          <div className="h-px bg-white/15"></div>
        </div>

        {/* Bottom Section */}
        
        <div className="flex flex-col md:flex-row justify-between items-center">
          <div className="mb-4 md:mb-0">
            <p className="text-sm text-white/75">
              © {new Date().getFullYear()} Cookie Banner Generator. Made with ❤️ in Canada.
            </p>
            <div className="mt-2 flex items-center space-x-2">
              <span className="text-xs text-white/75">Your Privacy Choices</span>
              <div className="flex items-center space-x-1">
                <div className="w-4 h-4 bg-white rounded-sm flex items-center justify-center">
                  <span className="text-navy text-xs">✓</span>
                </div>
                <span className="text-xs text-white/75">✓</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-white/75">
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
