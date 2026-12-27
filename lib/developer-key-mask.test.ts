import { describe, expect, it } from 'vitest'
import { maskDeveloperKeyPrefix } from './developer-key-mask'

describe('maskDeveloperKeyPrefix', () => {
  it('masks a stored prefix as a secret key', () => {
    expect(maskDeveloperKeyPrefix('cb_abcdefgh')).toBe('cb_••••efgh')
  })

  it('shows nothing of a prefix it does not recognise', () => {
    expect(maskDeveloperKeyPrefix('ck_abcdefgh')).toBe('cb_••••')
    expect(maskDeveloperKeyPrefix('cb_abc')).toBe('cb_••••')
  })
})
