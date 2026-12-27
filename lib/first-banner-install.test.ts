/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it } from 'vitest'
import { markHasEverCreatedBanner, readHasEverCreatedBanner } from './banner-lifetime'
import { noteBannerMade } from './first-banner-install'
import { isInstallPending } from './install-snippet'

describe('noteBannerMade', () => {
  beforeEach(() => localStorage.clear())

  it("asks only for an account's first banner to be installed next", () => {
    noteBannerMade('new-user', 'first')
    noteBannerMade('new-user', 'second')
    expect(isInstallPending('first')).toBe(true)
    expect(isInstallPending('second')).toBe(false)
    expect(readHasEverCreatedBanner('new-user')).toBe(true)
  })

  it('leaves an existing customer alone', () => {
    markHasEverCreatedBanner('customer')
    noteBannerMade('customer', 'another')
    expect(isInstallPending('another')).toBe(false)
  })

  it('goes by the server in a browser that has never seen the account', () => {
    noteBannerMade('customer', 'another', false)
    noteBannerMade('new-user', 'first', true)
    expect(isInstallPending('another')).toBe(false)
    expect(isInstallPending('first')).toBe(true)
    expect(readHasEverCreatedBanner('customer')).toBe(true)
  })

  it('still leaves them alone when the server sees no other banner: deleted, or their team has them', () => {
    markHasEverCreatedBanner('customer')
    noteBannerMade('customer', 'another', true)
    expect(isInstallPending('another')).toBe(false)
  })

  it('says nothing when it does not know whose banner it is', () => {
    noteBannerMade(undefined, 'b-1')
    noteBannerMade(null, 'b-2')
    expect(isInstallPending('b-1') || isInstallPending('b-2')).toBe(false)
  })
})
