import { notFound } from 'next/navigation'
import Link from 'next/link'
import { Metadata } from 'next'
import { getPostBySlug, getAllPosts, isValidBlogSlug } from '@/lib/blog/blog'
import { ArrowLeft, ChevronDown, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { TableOfContents } from '@/components/blog/table-of-contents'
import { MobileTableOfContents } from '@/components/blog/mobile-toc'
import { AuthorCard } from '@/components/blog/author-card'
import { ReadMoreSection } from '@/components/blog/read-more-section'
import { HashScrollHandler } from '@/components/blog/hash-scroll-handler'
import { FlickeringGrid } from '@/components/magicui/flickering-grid'
import { Header } from '@/components/landing/header'
import { Footer } from '@/components/landing/footer'
import { StructuredData } from '@/components/seo/structured-data'
import { BlogHeroCta } from '@/components/blog/blog-hero-cta'
import { BlogCTA } from '@/components/blog/blog-cta'
import { getAuthor } from '@/lib/authors'
import { formatDate } from '@/lib/utils'

// Every published post is built ahead. Any other address is a normal 404 page.
export const dynamicParams = false

export async function generateStaticParams() {
  return getAllPosts().map(({ slug }) => ({ slug }))
}

const SITE_URL = 'https://www.cookie-banner.ca'

/** Absolute self-canonical for the live route slug. Ignores stale frontmatter. */
function absolutePostUrl(slug: string): string {
  return `${SITE_URL}/blog/${slug}`
}

// Generate metadata for SEO
export async function generateMetadata(
  props: {
    params: Promise<{ slug: string }>
  }
): Promise<Metadata> {
  const params = await props.params
  if (!isValidBlogSlug(params.slug)) {
    return {
      title: 'Post Not Found',
      robots: { index: false, follow: false },
    }
  }

  const post = await getPostBySlug(params.slug)

  if (!post) {
    return {
      title: 'Post Not Found',
      robots: { index: false, follow: false },
    }
  }

  const canonicalUrl = absolutePostUrl(params.slug)

  return {
    title: post.title,
    description: post.description,
    ...(post.keywords && { keywords: post.keywords.join(', ') }),
    authors: [{ name: post.author }],
    alternates: {
      canonical: canonicalUrl,
      types: {
        'text/markdown': `${canonicalUrl}.md`,
      },
    },
    openGraph: {
      title: post.title,
      description: post.description,
      type: 'article',
      url: canonicalUrl,
      publishedTime: post.date,
      modifiedTime: post.updatedDate || post.date,
      authors: [post.author],
      images: [
        post.image
          ? post.image.startsWith('http')
            ? post.image
            : `${SITE_URL}${post.image}`
          : `${SITE_URL}/opengraph-image`,
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description: post.description,
      images: [
        post.image
          ? post.image.startsWith('http')
            ? post.image
            : `${SITE_URL}${post.image}`
          : `${SITE_URL}/opengraph-image`,
      ],
    },
  }
}

export default async function BlogPostPage(
  props: {
    params: Promise<{ slug: string }>
  }
) {
  const params = await props.params
  if (!isValidBlogSlug(params.slug)) {
    notFound()
  }

  const post = await getPostBySlug(params.slug)

  if (!post || !post.published) {
    notFound()
  }

  const date = new Date(post.date)
  const formattedDate = formatDate(date)
  const author = getAuthor(post.author || 'cookie-banner-team')

  const postUrl = absolutePostUrl(post.slug)

  // JSON-LD structured data for SEO
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.description,
    image: post.image || `${SITE_URL}/opengraph-image`,
    datePublished: post.date,
    dateModified: post.updatedDate || post.date,
    url: postUrl,
    author: {
      '@type': 'Person',
      name: post.author === 'cookie-banner-team' ? 'Cookie Banner Team' : post.author,
    },
    publisher: {
      '@type': 'Organization',
      name: 'Cookie Banner Generator',
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/logos/logo.svg`,
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': postUrl,
    },
  }

  return (
    <>
      {/* JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      
      {/* FAQ Structured Data if available */}
      {post.schema && (
        <StructuredData
          type="faq"
          data={post.schema.mainEntity || []}
        />
      )}

      {/* Breadcrumb Structured Data */}
      <StructuredData
        type="breadcrumb"
        data={[
          { name: 'Home', url: SITE_URL },
          { name: 'Blog', url: `${SITE_URL}/blog` },
          { name: post.title, url: postUrl },
        ]}
      />

      <div className="min-h-screen bg-background relative">
        <HashScrollHandler />
        <div className="absolute top-0 left-0 z-0 w-full h-[200px] [mask-image:linear-gradient(to_top,transparent_25%,black_95%)]">
          <FlickeringGrid
            className="absolute top-0 left-0 size-full"
            squareSize={4}
            gridGap={6}
            color="#6B7280"
            maxOpacity={0.2}
            flickerChance={0.05}
          />
        </div>

        <Header />

        <div className="space-y-4 border-b border-border relative z-10">
          <div className="max-w-7xl mx-auto flex flex-col gap-6 p-6">
            <div className="flex flex-wrap items-center gap-3 gap-y-5 text-sm text-muted-foreground">
              <Button variant="outline" size="icon" asChild className="h-6 w-6 shrink-0 p-0">
                <Link href="/blog">
                  <ArrowLeft className="h-4 w-4 text-foreground" aria-hidden="true" />
                  <span className="sr-only">Back to all articles</span>
                </Link>
              </Button>
              {post.tags && post.tags.length > 0 && (
                <div className="flex flex-wrap gap-3 text-muted-foreground">
                  {post.tags.slice(0, 3).map((tag: string) => (
                    <Badge
                      key={tag}
                      variant="outline"
                      className="h-6 w-fit px-3 text-sm font-medium bg-muted text-muted-foreground rounded-md border flex items-center justify-center"
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
              )}
              <time className="font-medium text-muted-foreground">
                {formattedDate}
              </time>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Clock className="h-4 w-4" />
                <span>{post.readingTime}</span>
              </div>
            </div>

            <h1 className="text-4xl md:text-5xl lg:text-6xl font-medium text-balance">
              {post.title}
            </h1>

            {post.description && (
              <p className="text-muted-foreground max-w-4xl md:text-lg md:text-balance">
                {post.description}
              </p>
            )}

            {post.heroCta && <BlogHeroCta {...post.heroCta} />}
          </div>
        </div>

        <div className="flex divide-x divide-border relative max-w-7xl mx-auto px-4 md:px-0 z-10">
          <div className="absolute max-w-7xl mx-auto left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] lg:w-full h-full border-x border-border p-0 pointer-events-none" />
          <main className="w-full p-0 overflow-hidden">
            {post.image && (
              <div className="relative w-full h-[500px] overflow-hidden object-cover border border-transparent">
                <img
                  src={post.image}
                  alt={post.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="p-6 lg:p-10">
              {/* Old "#table-of-contents" links land here at every width. */}
              <span id="table-of-contents" className="block scroll-mt-24" aria-hidden="true" />
              {post.headings.length > 0 && (
                <details className="group mb-8 max-w-[44rem] rounded-lg border border-border bg-card lg:hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
                    On this page
                    <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <nav aria-label="On this page" className="border-t border-border px-4 py-3">
                    <ul className="space-y-2 text-sm">
                      {post.headings.map((h) => (
                        <li key={h.id} className={h.level === 3 ? 'pl-3' : undefined}>
                          <a href={`#${h.id}`} className="text-muted-foreground transition-colors hover:text-foreground">
                            {h.text}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </nav>
                </details>
              )}
              <div className="prose dark:prose-invert max-w-[44rem]">
                {/* Blog content rendered from markdown — trusted source, not user input */}
                <div dangerouslySetInnerHTML={{ __html: post.content }} />
              </div>
              <div className="not-prose mt-10">
                <BlogCTA />
              </div>
            </div>
            <div className="mt-10">
              <ReadMoreSection
                currentSlug={post.slug}
                currentTags={post.tags}
              />
            </div>
          </main>

          <aside className="hidden lg:block w-[350px] flex-shrink-0 p-6 lg:p-10 bg-muted/60 dark:bg-muted/20">
            <div className="sticky top-20 space-y-8">
              <AuthorCard author={author} />
              <div className="border border-border rounded-lg p-6 bg-card">
                <TableOfContents initialHeadings={post.headings} />
              </div>
              <BlogCTA compact />
            </div>
          </aside>
        </div>

        <MobileTableOfContents headings={post.headings} />
        <Footer />
      </div>
    </>
  )
}
