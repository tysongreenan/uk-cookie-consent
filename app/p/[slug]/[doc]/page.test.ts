import { JSDOM } from 'jsdom'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

import { generatePrivacyPolicy } from '@/lib/privacy-policy/generator'

const h = vi.hoisted(() => ({ policy: {} as Record<string, unknown> }))
vi.mock('@/lib/privacy-policy/resolve-hosted', async (original) => ({
  ...(await original<object>()),
  resolvePublishedPolicy: async () => ({ kind: 'found', policy: h.policy }),
}))

const show = async (policy: Record<string, unknown>) => {
  h.policy = { slug: 'acme', language: 'en', ...policy }
  const { default: Page } = await import('./page')
  const params = Promise.resolve({ slug: 'acme', doc: 'privacy-policy' })
  return new JSDOM(renderToStaticMarkup(await Page({ params }))).window.document
}

it('shows an already saved policy as clean HTML', async () => {
  const page = await show({
    inputs: { businessName: 'Acme </script><script>run()</script>' },
    content_json: { sections: [{ faqQuestion: 'Why? </script><script>run()</script>', faqAnswer: 'Because' }] },
    content_html: '<h1>Policy</h1><h2 id="contact">Contact</h2><p onclick="run()">Write to us</p><script>run()</script>',
  })
  const scripts = Array.from(page.querySelectorAll('script'))
  expect(scripts.map((s) => s.type)).toEqual(Array(3).fill('application/ld+json'))
  expect(JSON.parse(scripts[0].text).publisher.name).toBe('Acme </script><script>run()</script>')
  expect(JSON.parse(scripts[2].text).mainEntity[0].name).toContain('Why?')
  expect(page.querySelector('.policy-document')!.innerHTML).toBe('<h2 id="contact">Contact</h2><p>Write to us</p>')
})

it('shows a generated policy in full', async () => {
  const { contentHtml } = generatePrivacyPolicy({
    businessName: 'Acme', businessType: 'website', websiteUrl: 'https://example.com', contactEmail: 'a@example.com',
    country: 'Canada', dataCollected: ['email'], collectionMethods: ['forms'], cookieCategories: ['analytics'],
    thirdPartyServices: [], dataPurposes: [], sharesDataWithThirdParties: false, transfersDataInternationally: false,
    dataRetentionPeriod: '1_year', allowsUserDeletion: true, allowsUserExport: true, jurisdictions: ['pipeda'],
    language: 'en', collectsChildrenData: false,
  })
  const page = await show({ inputs: { businessName: 'Acme' }, content_html: contentHtml })
  const headings = new JSDOM(contentHtml).window.document.querySelectorAll('h2')
  expect(page.querySelectorAll('.policy-document h2')).toHaveLength(headings.length)
})
