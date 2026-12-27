import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import nextConfig from '../../../next.config.mjs'

const root = path.resolve(__dirname, '../../..')
const read = (file: string) => readFileSync(path.join(root, file), 'utf8')
const hasGuide = (slug: string) => existsSync(path.join(root, 'app/integrations', slug, 'page.tsx'))

const sources = ['app', 'components', 'content', 'lib'].flatMap((folder) =>
  readdirSync(path.join(root, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(tsx?|md)$/.test(file) && !/\.test\.tsx?$/.test(file))
    .map((file) => path.join(folder, file))
    .filter((file) => statSync(path.join(root, file)).isFile()), // app/sitemap.md is a folder
)

// Only links: after a quote or bracket, our own domain, or the sitemap's `${baseUrl}`.
// That leaves out /dashboard/integrations and import paths.
const LINK = /(?:["'`(]|cookie-banner\.ca|\$\{baseUrl\})\/integrations\/([a-z0-9-]+)/g

describe('links to integration guides', () => {
  it('all go to a guide that exists', () => {
    const links = sources.flatMap((file) =>
      Array.from(read(file).matchAll(LINK), ([, slug]) => ({ file, slug })),
    )
    expect(links.length).toBeGreaterThan(20)
    expect(links.filter(({ slug }) => !hasGuide(slug))).toEqual([])
  })

  it('holds for the cards on the integrations page too', () => {
    const slugs = Array.from(read('app/integrations/page.tsx').matchAll(/slug: '([a-z0-9-]+)'/g), (m) => m[1])
    expect(slugs).toContain('wordpress')
    expect(slugs.filter((slug) => !hasGuide(slug))).toEqual([])
  })

  it('sends the page that is off to the guide list, without telling browsers it is for good', async () => {
    const redirects = await nextConfig.redirects!()
    const off = redirects.find((r) => r.source === '/integrations/ai')
    expect(off).toMatchObject({ destination: '/integrations', permanent: false })
    expect(hasGuide('ai')).toBe(false)
  })
})
