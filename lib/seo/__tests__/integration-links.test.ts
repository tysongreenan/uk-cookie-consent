import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import nextConfig from '../../../next.config.mjs'
import sitemap from '../../../app/sitemap'
import { renderLlmsTxt, renderSitemapMd } from '../llms-catalog'

const root = path.resolve(__dirname, '../../..')
const hasPage = (pathname: string) => existsSync(path.join(root, 'app', pathname, 'page.tsx'))
const integrationPaths = (text: string) => text.match(/\/integrations(?:\/[a-z0-9-]+)?/g) ?? []

describe('integration links', () => {
  // A page can be taken down while a list still points at it.
  it.each([
    ['sitemap.xml', () => sitemap().map((entry) => entry.url).join('\n')],
    ['llms.txt', renderLlmsTxt],
    ['sitemap.md', renderSitemapMd],
    ['docs.md', () => readFileSync(path.join(root, 'content/pages/docs.md'), 'utf8')],
    ['footer', () => readFileSync(path.join(root, 'components/landing/footer.tsx'), 'utf8')],
  ])('%s only lists guides that exist', (_name, read) => {
    const paths = integrationPaths(read())
    expect(paths.length).toBeGreaterThan(0)
    expect(paths.filter((p) => !hasPage(p))).toEqual([])
  })

  it('sends the page that is off to the guide list, without telling browsers it is for good', async () => {
    const redirects = await nextConfig.redirects!()
    const off = redirects.find((r) => r.source === '/integrations/ai')
    expect(off).toMatchObject({ destination: '/integrations', permanent: false })
    expect(hasPage('/integrations/ai')).toBe(false)
    expect(hasPage('/integrations')).toBe(true)
  })
})
