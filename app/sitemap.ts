import { MetadataRoute } from 'next'
import { getAllPosts } from '@/lib/blog/blog'
import { getActiveHelpCategories, getAllHelpArticles, helpArticlePath } from '@/lib/help/help'

/**
 * Optimized sitemap.xml for Google crawl budget
 * 
 * Strategy:
 * - Prioritize high-value pages (homepage, features, compliance, pricing)
 * - Set realistic changeFrequency based on content update patterns
 * - lastModified only from content dates (blog, help); none on hand-coded pages
 * - Exclude low-value pages (auth, dashboard, test pages)
 * - Group by priority for better crawl budget allocation
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://www.cookie-banner.ca'
  // lastmod only where the date comes from the content itself (blog and help
  // frontmatter). Hand-coded pages have no reliable edit date, and a guessed or
  // stale lastmod teaches Google to ignore the dates for the whole sitemap, so
  // those entries leave it out.
  let latestPostDate: Date | undefined
  try {
    for (const post of getAllPosts()) {
      const d = new Date(post.updatedDate || post.date || '')
      if (!isNaN(d.getTime()) && (!latestPostDate || d > latestPostDate)) latestPostDate = d
    }
  } catch {
    // Blog unavailable: the blog index goes out without a date
  }

  // Priority 1.0 - Homepage (most important)
  const homepage: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      changeFrequency: 'weekly',
      priority: 1.0,
    },
  ]

  // Priority 0.9 - High-value conversion pages
  const highPriorityPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/pricing`,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/integrations`,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/compliance`,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/features`,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/features/will-this-keep-me-compliant`,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/features/privacy-laws`,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/features/how-it-works`,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/features/multi-language`,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/features/accessibility-widget`,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/features/what-you-get`,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/compliance/gdpr`,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/compliance/pipeda`,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/compliance/ccpa`,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
  ]

  // Priority 0.8 - Important supporting pages
  const importantPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/about`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/blog`,
      ...(latestPostDate ? { lastModified: latestPostDate } : {}),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/tools/cookie-scanner`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/tools/privacy-policy`,
      changeFrequency: 'monthly',
      priority: 0.85,
    },
    {
      url: `${baseUrl}/tools/cookie-policy`,
      changeFrequency: 'monthly',
      priority: 0.75,
    },
    {
      url: `${baseUrl}/tools`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/free-cookie-banner`,
      changeFrequency: 'monthly',
      priority: 0.85,
    },
    {
      url: `${baseUrl}/free-cookie-banner-generator`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/law-25-cookie-banner`,
      changeFrequency: 'monthly',
      priority: 0.85,
    },
    {
      url: `${baseUrl}/compare`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/compare/cookiebot-alternative`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/compare/onetrust-alternative`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/compare/cookieyes-alternative`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/compare/termly-alternative`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/contact`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/changelog`,
      changeFrequency: 'weekly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/support`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/help`,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/docs`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/roadmap`,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/ccpa-cookie-banner`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/law-25-cookie-banner`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/free-cookie-banner-generator`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/cookie-banner-text-generator`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/cookie-policy-template`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/free-cookie-banner`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/solutions`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
  ]

  // Priority 0.7 - Integration pages (important but lower priority)
  const integrationPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/integrations/wordpress`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/integrations/shopify`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/integrations/google-tag-manager`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/integrations/squarespace`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/integrations/wix`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/integrations/react`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/integrations/brizy`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/integrations/ai`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
  ]

  // Priority 0.6 - Solution pages
  const solutionPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/solutions/ecommerce`,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/solutions/saas`,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/solutions/healthcare`,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/solutions/finance`,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/solutions/education`,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
  ]

  // Priority 0.7 - Location pages
  const locationPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/locations`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/locations/canada`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/locations/eu`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/locations/us`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/locations/uk`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
  ]

  // Priority 0.5 - Legal/Supporting pages
  const legalPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/privacy-policy`,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/terms`,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
  ]

  // Blog posts (Priority 0.7 - content marketing)
  let blogPosts: MetadataRoute.Sitemap = []
  try {
    const posts = getAllPosts()
    blogPosts = posts
      .filter((post) => {
        // Only include posts with valid dates
        if (!post.date) return false
        const postDate = new Date(post.date)
        return !isNaN(postDate.getTime())
      })
      .map((post) => ({
        url: `${baseUrl}/blog/${post.slug}`,
        lastModified: new Date(post.updatedDate || post.date!),
        changeFrequency: 'monthly' as const,
        priority: 0.7,
      }))
  } catch (error) {
    // If blog posts can't be loaded, continue without them
    console.warn('Could not load blog posts for sitemap:', error)
  }

  // Help center categories and articles
  let helpPages: MetadataRoute.Sitemap = []
  try {
    helpPages = [
      ...getActiveHelpCategories().map((c) => ({
        url: `${baseUrl}/help/${c.slug}`,
        changeFrequency: 'monthly' as const,
        priority: 0.6,
      })),
      ...getAllHelpArticles().map((a) => ({
        url: `${baseUrl}${helpArticlePath(a)}`,
        ...(a.updated ? { lastModified: new Date(`${a.updated}T12:00:00Z`) } : {}),
        changeFrequency: 'monthly' as const,
        priority: 0.6,
      })),
    ]
  } catch (error) {
    console.warn('Could not load help articles for sitemap:', error)
  }

  // Combine all pages in priority order, dropping duplicate URLs
  const combined = [
    ...homepage,
    ...highPriorityPages,
    ...importantPages,
    ...integrationPages,
    ...solutionPages,
    ...locationPages,
    ...blogPosts,
    ...helpPages,
    ...legalPages,
  ]

  const seen = new Set<string>()
  return combined.filter((entry) => {
    if (seen.has(entry.url)) return false
    seen.add(entry.url)
    return true
  })
}

