import { describe, expect, it } from 'vitest'
import { countryLabel, formatStatDate } from './analytics'

describe('formatStatDate', () => {
  it('keeps the stored day regardless of the viewer timezone', () => {
    const prev = process.env.TZ
    process.env.TZ = 'America/Toronto'
    try {
      expect(formatStatDate('2026-12-06')).toBe('6 Dec')
      expect(formatStatDate('2026-12-06', { day: 'numeric', month: 'short', year: 'numeric' })).toBe('6 Dec 2026')
    } finally {
      process.env.TZ = prev
    }
  })
})

describe('countryLabel', () => {
  it('shows names, Unknown for the unknown bucket, and the code as fallback', () => {
    expect(countryLabel('CA')).toBe('Canada')
    expect(countryLabel('unknown')).toBe('Unknown')
    expect(countryLabel('??')).toBe('??')
  })
})
