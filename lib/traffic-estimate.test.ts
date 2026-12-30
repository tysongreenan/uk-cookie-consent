import { describe, expect, it } from 'vitest'
import { answerFor, cleanDomain } from './traffic-estimate'

describe('answerFor', () => {
  it('points at Free when the range is too wide or makes no sense', () => {
    for (const [low, high] of [[50_000, 250_000], [0, 100], [100, 50], [NaN, 100], [100, NaN]]) {
      expect(answerFor('a.example', low, high), `${low} to ${high}`).toMatchObject({ status: 'unknown', plan: 'free', title: '' })
    }
  })

  it('names a plan only for a narrow range', () => {
    expect(answerFor('a.example', 120_000, 300_000)).toMatchObject({ status: 'found', plan: 'pro_annual' })
    expect(answerFor('a.example', 2_000_000, 5_000_000)).toMatchObject({ status: 'found', plan: 'business_max' })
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
