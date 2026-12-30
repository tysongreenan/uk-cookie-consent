import { JSDOM } from 'jsdom'
import { describe, expect, it } from 'vitest'

import { generateCookiePolicy, inputsToCookiePolicy } from '@/lib/cookie-policy/generator'
import { generatePrivacyPolicy } from '@/lib/privacy-policy/generator'
import type { PrivacyPolicyInputs } from '@/types'
import { cleanPolicyHtml, jsonForScript } from './clean-html'

const { document } = new JSDOM().window

/** What a browser makes of the HTML: tags, text, attributes and parsed styles. */
function outline(html: string): string {
  const root = document.createElement('div')
  root.innerHTML = html
  const walk = (node: Node): unknown => {
    if (node.nodeType !== 1) return node.textContent
    const el = node as HTMLElement
    const attributes = Array.from(el.attributes)
      .map(({ name, value }) => [name, name === 'style' ? el.style.cssText : value])
      .sort()
    return [el.tagName, attributes, Array.from(el.childNodes).map(walk)]
  }
  return JSON.stringify(walk(root))
}

const full: PrivacyPolicyInputs = {
  businessName: `Léa & Fils "L'Atelier" <Inc.>`,
  businessType: 'ecommerce',
  websiteUrl: 'https://example.com/shop?a=1&b=2',
  contactEmail: 'privacy+web@example.com',
  country: 'Canada',
  province: 'Quebec',
  logoUrl: 'https://example.com/logo.png',
  dataCollected: ['name', 'email', 'payment_data', 'health_info', 'something_else'],
  collectionMethods: ['forms', 'cookies', 'analytics', 'purchases'],
  cookieCategories: ['necessary', 'functional', 'analytics', 'marketing', 'social_media'],
  cookies: [
    { name: '_ga', provider: 'Google <Analytics>', category: 'analytics', duration: '2 years', purpose: 'Counts & compares visits' },
    { name: 'sid', category: 'necessary' },
  ],
  thirdPartyServices: ['google_analytics', 'stripe', 'my_own_tool'],
  dataPurposes: ['service_delivery', 'marketing'],
  sharesDataWithThirdParties: true,
  thirdPartyRecipients: ['Shipping partner', 'A & B'],
  transfersDataInternationally: true,
  dataRetentionPeriod: 'custom',
  customRetentionPeriod: '18 months > 1 year',
  allowsUserDeletion: true,
  allowsUserExport: true,
  jurisdictions: [],
  language: 'en',
  collectsChildrenData: true,
  minimumAge: 13,
}
const minimal: PrivacyPolicyInputs = {
  ...full,
  businessName: 'Acme',
  dataCollected: [],
  collectionMethods: [],
  cookieCategories: [],
  cookies: [],
  thirdPartyServices: [],
  dataPurposes: [],
  sharesDataWithThirdParties: false,
  thirdPartyRecipients: undefined,
  transfersDataInternationally: false,
  dataRetentionPeriod: 'as_needed',
  customRetentionPeriod: undefined,
  allowsUserDeletion: false,
  allowsUserExport: false,
  collectsChildrenData: false,
  minimumAge: undefined,
}

const LAWS = ['gdpr', 'ccpa', 'pipeda', 'law25']
const combinations = Array.from({ length: 2 ** LAWS.length }, (_, n) => LAWS.filter((_, i) => n & (1 << i)))

describe('policies we generate come out the same', () => {
  for (const language of ['en', 'fr'] as const) {
    it.each(combinations.map((laws) => [laws.join('+') || 'no specific law', laws] as const))(
      `${language}, %s`,
      (_label, jurisdictions) => {
        for (const inputs of [full, minimal]) {
          const { contentHtml } = generatePrivacyPolicy({ ...inputs, language, jurisdictions })
          const cleaned = cleanPolicyHtml(contentHtml)
          expect(outline(cleaned)).toBe(outline(contentHtml))
          expect(cleanPolicyHtml(cleaned)).toBe(cleaned)
        }
      }
    )
  }

  it('cookie policies, with a logo', () => {
    const { contentHtml } = generateCookiePolicy(inputsToCookiePolicy({ ...full, jurisdictions: LAWS }))
    expect(outline(cleanPolicyHtml(contentHtml))).toBe(outline(contentHtml))
  })
})

it('keeps the formatting people paste into the editor', () => {
  const pasted =
    '<div><b>Bold</b> <span style="color: rgb(34, 34, 34); font-family: Arial, sans-serif; font-size: 11pt; font-weight: 700; margin: 0px auto 10px">text</span><br></div>' +
    '<ol start="3" type="a"><li>One</li></ol><hr><blockquote>Quote</blockquote>' +
    '<table><tbody><tr><td colspan="2" style="border: 1px solid rgb(0, 0, 0); vertical-align: top">Cell</td></tr></tbody></table>' +
    '<p><a href="#data-retention">Below</a> <a href="/contact">Contact</a> <a href="tel:+15551234567">Call</a> <img src="https://example.com/a.png" alt="A"></p>' +
    '<section><h2 id="cookies" align="center">Cookies</h2><p style="margin-left: 36pt; text-indent: -18pt; padding-left: 1.27cm; line-height: 107%">Indented</p></section>' +
    '<address>1 Main St</address><p><font color="#333333" size="2">Old</font> <del>gone</del> <mark>new</mark> <img src="http://example.com/a.png"></p>'
  expect(outline(cleanPolicyHtml(pasted))).toBe(outline(pasted))
})

describe('drops what a policy has no use for', () => {
  it.each([
    ['script tags', '<p>Hi</p><script>run()</script><SCRIPT SRC=//x.test/a.js></SCRIPT>'],
    ['script tags split in two', '<scr<script>ipt>run()</scr</script>ipt>'],
    ['event attributes', '<p onclick="run()">Hi</p><img src=x onerror=run()><details open ontoggle=run()>Hi</details>'],
    ['event attributes without spaces', '<img/src="https://x.test/a"/onerror="run()"><p\nonmouseover\n=run()>Hi</p>'],
    ['script links', '<a href="javascript:run()">a</a><a href=" JaVaScRiPt:run()">b</a><a href="java&#10;script:run()">c</a>'],
    ['script links written as entities', '<a href="&#x6A;avascript&colon;run()">a</a><a href="\u0001javascript:run()">b</a>'],
    ['data and vbscript links', '<a href="data:text/html,<script>run()</script>">a</a><a href="vbscript:run()">b</a>'],
    ['frames and embeds', '<iframe src="https://x.test"></iframe><iframe srcdoc="<script>run()</script>"></iframe><object data="x"></object><embed src="x">'],
    ['svg and math', '<svg onload=run()><script>run()</script><a xlink:href="javascript:run()">a</a></svg><math><mtext><style><img src=x onerror=run()></style></mtext></math>'],
    ['markup hidden in raw text', '<noscript><p title="</noscript><img src=x onerror=run()>"></noscript><textarea></textarea><img src=x onerror=run()></textarea><xmp><script>run()</script></xmp>'],
    ['markup hidden in comments', '<!--><img src=x onerror=run()>--><!-- --!><script>run()</script> -->'],
    ['forms', '<form action="https://x.test"><input name="password"><button formaction="javascript:run()">Go</button></form>'],
    ['page-level tags', '<base href="https://x.test/"><meta http-equiv="refresh" content="0;url=https://x.test"><link rel="stylesheet" href="https://x.test/a.css"><style>body{display:none}</style>'],
  ])('%s', (_label, html) => {
    const cleaned = cleanPolicyHtml(html)
    const root = document.createElement('div')
    root.innerHTML = cleaned

    for (const el of Array.from(root.querySelectorAll('*'))) {
      expect(['P', 'A', 'IMG', 'DIV', 'SPAN']).toContain(el.tagName)
      for (const { name, value } of Array.from(el.attributes)) {
        expect(['href', 'src', 'title']).toContain(name)
        if (name !== 'title') expect(value).toMatch(/^(https?:|x$)/)
      }
    }
  })

  it('styles and classes that could cover the page or load something', () => {
    const cleaned = cleanPolicyHtml(
      '<div class="fixed inset-0 policy-subheading" style="position:fixed;inset:0;z-index:9999;opacity:0;background:url(https://x.test/a);background-color:expression(run());margin:-900px;width:calc(100vw);color:red">Hi</div>' +
        '<a href="https://x.test" style="padding:9999px;font-size:900px;line-height:99;border:900px solid red;margin-top:99em">Hi</a>' +
        '<p class="fixed policy-subheading" id="__next">Hi</p><h2 id="dataLayer">Hi</h2><h2 id="data-retention">Hi</h2>'
    )
    expect(cleaned).toBe(
      '<div style="color:red">Hi</div><a href="https://x.test">Hi</a><p class="policy-subheading">Hi</p><h2>Hi</h2><h2 id="data-retention">Hi</h2>'
    )
  })

  it('anything that is not text', () => {
    expect(cleanPolicyHtml(undefined)).toBe('')
    expect(cleanPolicyHtml({ toString: () => '<script>' })).toBe('')
  })
})

it('keeps structured data inside its script tag', () => {
  const value = { name: 'A </script><script>run()</script> <!-- B' }
  const json = jsonForScript(value)
  expect(json).not.toContain('<')
  expect(JSON.parse(json)).toEqual(value)
})
