import { describe, expect, it } from 'vitest'
import { siteSize } from './busy-sites'
import { answerFor, cleanDomain } from './traffic-estimate'

describe('answerFor', () => {
  it('names a plan only for the busiest sites, and Free for all others', () => {
    expect(answerFor('a.example', 'top')).toMatchObject({ status: 'found', plan: 'business_max' })
    expect(answerFor('a.example', 'busy')).toEqual({ status: 'unknown', domain: 'a.example', title: '', plan: 'free', busy: true })
    expect(answerFor('a.example', null)).toEqual({ status: 'unknown', domain: 'a.example', title: '', plan: 'free', busy: false })
  })
})

describe('siteSize', () => {
  it('finds well-known sites in the list and nothing for made-up ones', () => {
    expect(siteSize('nytimes.com')).toBe('top')
    expect(siteSize('wikivoyage.org')).toBeNull()
    expect(siteSize('your-bakery.example')).toBeNull()
  })
})

describe('cleanDomain', () => {
  it('keeps only the host', () => {
    expect(cleanDomain(' https://www.Shop.example/page?x=1 ')).toBe('shop.example')
    expect(cleanDomain('shop.example')).toBe('shop.example')
  })

  it('refuses anything that is not a public domain name', () => {
    for (const bad of ['', 'localhost', '127.0.0.1', 'user:pw@shop.example', 'shop.example:8080', 'ftp://shop.example', 'javascript:alert(1)', 'a b.example', 42, null, `${'a'.repeat(301)}.example`]) {
      expect(cleanDomain(bad), String(bad)).toBeNull()
    }
  })
})
