import { Metadata } from 'next'
import Link from 'next/link'
import { byPricing } from '@/lib/pricing-words'
import { BANNER_KB } from '@/lib/banner-size'

export const metadata: Metadata = {
  title: 'Cookie Banner Generator - Demo',
  description: 'Watch our Cookie Banner Generator in action',
  robots: 'noindex, nofollow', // Keep hidden from search engines
}

export default function DemoPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="container mx-auto px-4">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-4">
              Cookie Banner Generator - Demo
            </h1>
            <p className="text-lg text-gray-600">
              {byPricing('Watch how easy it is to create GDPR and PIPEDA compliant cookie banners for any website', 'Watch how easy it is to create cookie banners with GDPR and PIPEDA modes for any website')}
            </p>
          </div>

          {/* Video Container */}
          <div className="bg-white rounded-lg shadow-lg p-8 mb-8">
            <div className="text-center">
              <div className="bg-gradient-to-r from-red-500 to-red-600 rounded-lg p-8 mb-6">
                <div className="text-white">
                  <div className="text-6xl mb-4">▶️</div>
                  <h3 className="text-2xl font-bold mb-2">Watch the Demo Video</h3>
                  <p className="text-red-100 mb-6">
                    {byPricing('See how easy it is to create GDPR and PIPEDA compliant cookie banners for any website', 'See how easy it is to create cookie banners with GDPR and PIPEDA modes for any website')}
                  </p>
                  <a
                    href="https://www.youtube.com/watch?v=6wZ947TgoUE"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center bg-white text-red-600 px-8 py-4 rounded-lg font-semibold text-lg hover:bg-gray-100 transition-colors shadow-lg"
                  >
                    <svg className="w-6 h-6 mr-3" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                    </svg>
                    Watch on YouTube
                  </a>
                </div>
              </div>
              
              {/* Alternative: Direct link for easy copying */}
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-sm text-gray-600 mb-2">Direct video link:</p>
                <div className="bg-white border rounded-lg p-3 font-mono text-sm text-gray-800 break-all">
                  https://www.youtube.com/watch?v=6wZ947TgoUE
                </div>
              </div>
            </div>
          </div>

          {/* Demo Description */}
          <div className="bg-white rounded-lg shadow-lg p-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-6">
              What You'll See in This Demo
            </h2>
            
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">
                  🎨 Visual Banner Builder
                </h3>
                <ul className="text-gray-600 space-y-2">
                  <li>• Real-time preview as you customize</li>
                  <li>• Color picker for brand matching</li>
                  <li>• Multiple positioning options</li>
                  <li>• Custom text and button labels</li>
                </ul>
              </div>

              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">
                  🔐 Account Integration
                </h3>
                <ul className="text-gray-600 space-y-2">
                  <li>• Sign in with existing accounts</li>
                  <li>• Sync configurations across platforms</li>
                  <li>• Save multiple banner designs</li>
                  <li>• Access from anywhere</li>
                </ul>
              </div>

              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">
                  💻 One-line install
                </h3>
                <ul className="text-gray-600 space-y-2">
                  <li>• Copy a single script tag</li>
                  <li>• Paste it into your site header</li>
                  <li>• Works on WordPress, Shopify, and custom sites</li>
                  <li>• No plugins or apps required</li>
                </ul>
              </div>

              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">
                  ⚖️ Legal Compliance
                </h3>
                <ul className="text-gray-600 space-y-2">
                  <li>• EU mode waits for opt-in</li>
                  <li>• Canada mode is a PIPEDA-style notice. Not CASL</li>
                  <li>• Quebec opt-in is a Pro geo rule, plus French</li>
                  <li>• A banner does not make a site compliant</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Features Overview */}
          <div className="bg-white rounded-lg shadow-lg p-8 mt-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-6">
              Key Features
            </h2>
            
            <div className="grid md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="bg-blue-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl">🎨</span>
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Visual Builder</h3>
                <p className="text-gray-600 text-sm">Create beautiful banners with live preview and no coding required</p>
              </div>

              <div className="text-center">
                <div className="bg-green-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl">⚖️</span>
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Legal Compliance</h3>
                <p className="text-gray-600 text-sm">Modes for GDPR, PIPEDA, and CCPA. Not CASL, and not a compliance guarantee</p>
              </div>

              <div className="text-center">
                <div className="bg-purple-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl">💻</span>
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Copy-paste install</h3>
                <p className="text-gray-600 text-sm">One script tag. Works on any site that can include JavaScript.</p>
              </div>
            </div>
          </div>

          {/* CTA Section */}
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg shadow-lg p-8 mt-8 text-white text-center">
            <h2 className="text-2xl font-bold mb-4">
              Ready to Get Started?
            </h2>
            <p className="text-lg mb-6 opacity-90">
              Create your cookie banner in a few minutes — no coding required
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <a
                href="/builder"
                className="bg-white text-blue-600 px-6 py-3 rounded-lg font-semibold hover:bg-gray-100 transition-colors"
              >
                Create Free Account
              </a>
              <Link
                href="/"
                className="border-2 border-white text-white px-6 py-3 rounded-lg font-semibold hover:bg-white hover:text-blue-600 transition-colors"
              >
                Learn More
              </Link>
            </div>
          </div>

          {/* Technical Specs */}
          <div className="bg-gray-100 rounded-lg p-6 mt-8">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Technical Specifications
            </h3>
            <div className="grid md:grid-cols-2 gap-4 text-sm text-gray-600">
              <div>
                <strong>File Size:</strong> About {BANNER_KB} KB gzipped
              </div>
              <div>
                <strong>Compatibility:</strong> All modern browsers
              </div>
              <div>
                <strong>Performance:</strong> Lightweight, no external dependencies
              </div>
              <div>
                <strong>Updates:</strong> Automatic via the hosted script
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
