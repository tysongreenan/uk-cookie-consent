import { describe, expect, it } from 'vitest'
import { siteSize } from './busy-sites'
import { PLAN_ORDER, PLAN_SETTINGS } from './plan-settings'
import { SIZE_GROUPS, VIEWS_PER_VISITOR, VISITOR_CHOICES, answerFor, cleanDomain, type SizeGroup } from './traffic-estimate'

describe('answerFor', () => {
  const expected: Record<SizeGroup, [string, string]> = {
    1_000: ['business_max', 'Business is the closest. Over 6 million views a month, our best guess.'],
    5_000: ['business_max', 'Business is the closest. Over 6 million views a month, our best guess.'],
    10_000: ['business_max', 'Business is the closest. Over 6 million views a month, our best guess.'],
    50_000: ['business_max', 'Business fits. About 3.5 million views a month, our best guess.'],
    100_000: ['business_max', 'Business fits. About 2 million views a month, our best guess. You can switch later.'],
    500_000: ['business', 'Business fits. About 400,000 views a month, our best guess. You can switch later.'],
    1_000_000: ['pro_annual', 'Pro fits. About 150,000 views a month, our best guess.'],
  }
  it.each(SIZE_GROUPS)('names one plan for the group of %d', (size) => {
    const { plan, title, basis } = answerFor(size)!
    expect([plan, `${title} ${basis}`]).toEqual(expected[size])
  })

  it('never sends one of the 100,000 busiest sites to Free or Starter', () => {
    for (const typed of ['https://www.nytimes.com/section/world', 'https://www.bbc.co.uk', 'ikea.com', 'gymshark.com', 'monzo.com', 'icebreaker.com']) {
      const size = siteSize(cleanDomain(typed)!)
      expect(size, typed).toBeLessThanOrEqual(100_000)
      expect(['free', 'starter'], typed).not.toContain(answerFor(size)!.plan)
    }
  })

  it('says nothing about a site outside the list', () => {
    expect(answerFor(null)).toBeNull()
  })
})

describe('VISITOR_CHOICES', () => {
  it('has one choice per plan limit, then "Not sure"', () => {
    expect(VISITOR_CHOICES.map(({ label, answer }) => [label, answer.plan])).toEqual([
      ['Up to 1,000', 'free'], ['Up to 10,000', 'starter'], ['Up to 250,000', 'pro_annual'], ['Up to 1M', 'business'], ['Over 1M', 'business_max'], ['Not sure', 'free'],
    ])
  })

  it('never promises more visitors than the plan has views for', () => {
    for (const plan of PLAN_ORDER) {
      const { basis } = VISITOR_CHOICES.find(({ value }) => value === plan)!.answer
      const [, number, million] = basis.match(/about ([\d.,]+)( million)? visitors/)!
      expect(Number(number.replace(/,/g, '')) * (million ? 1_000_000 : 1) * VIEWS_PER_VISITOR, plan).toBeLessThanOrEqual(PLAN_SETTINGS[plan].monthlyViews)
    }
  })
})

describe('siteSize', () => {
  it('finds well-known sites in the list and nothing for made-up ones', () => {
    expect(siteSize('wikipedia.org')).toBe(1_000)
    expect(siteSize('en.wikipedia.org')).toBe(1_000)
    expect(siteSize('nytimes.com')).toBeLessThanOrEqual(10_000)
    expect(siteSize('your-bakery.example')).toBeNull()
  })

  it('reads another address of a listed company as that company', () => {
    expect(siteSize('no-such-part-of-it.nytimes.com')).toBe(siteSize('nytimes.com'))
  })

  it("doesn't give a site its host's size", () => {
    for (const host of ['myshopify.com', 'wixsite.com', 'wordpress.com', 'squarespace.com', 'github.io', 'blogspot.com', 'etsy.com', 'sites.google.com', 'co.uk', 'gov.uk', 'gov.br', 'nhs.uk', 'bandcamp.com', 'mykajabi.com']) {
      expect(siteSize(`no-such-bakery-42.${host}`), host).toBeNull()
    }
    expect(siteSize(cleanDomain('https://www.facebook.com/no-such-bakery-42')!)).toBeNull()
    expect(siteSize(cleanDomain('https://www.facebook.com/x.nytimes.com')!)).toBeNull()
    expect(siteSize(cleanDomain('https://www.facebook.com/')!)).toBe(1_000)
    expect(siteSize(cleanDomain('https://www.gov.uk/')!)).toBe(1_000)
  })
})

describe('cleanDomain', () => {
  it('keeps only the host, whatever way it is typed', () => {
    for (const typed of [
      'shop.example', ' https://www.Shop.example/page?x=1#y ', 'http://shop.example:8080/', 'HTTPS://SHOP.EXAMPLE', 'https:/shop.example', 'https//shop.example', 'http//www.shop.example',
      'https:shop.example', 'ttps://shop.example', 'https://https://shop.example', '//shop.example', 'www.shop.example.', 'wwww.shop.example', 'www,shop,example', 'shop .example', 'shop..example', 'shop.example/a b', '<https://shop.example>', 'shop.example:443',
    ]) expect(cleanDomain(typed), typed).toBe('shop.example')
  })

  it('leaves real names that start with w alone', () => {
    expect(cleanDomain('ww.com')).toBe('ww.com')
    expect(cleanDomain('www.com/x.y')).toBe('www.com')
    expect(cleanDomain('www.ww.com')).toBe('ww.com')
    expect(cleanDomain('wwf.org')).toBe('wwf.org')
  })

  it('mends endings that do not exist', () => {
    expect(cleanDomain('shop.con')).toBe('shop.com')
    expect(cleanDomain('shop.ogr')).toBe('shop.org')
    expect(cleanDomain('shop.co')).toBe('shop.co')
  })

  it("keeps the path for a page on somebody else's site", () => {
    expect(cleanDomain('https://www.facebook.com/my-bakery')).toBe('facebook.com/my-bakery')
    expect(cleanDomain('https://my-bakery.example/shop')).toBe('my-bakery.example')
  })

  it('refuses anything that is not a public domain name', () => {
    for (const bad of ['', 'localhost', 'shop', '127.0.0.1', '[::1]', 'me@shop.example', 'user:pw@shop.example', 'ftp://shop.example', 'mailto:me@shop.example', 'javascript:alert(1)', 'my shop.example', 42, null, `${'a'.repeat(301)}.example`]) {
      expect(cleanDomain(bad), String(bad)).toBeNull()
    }
  })
})
