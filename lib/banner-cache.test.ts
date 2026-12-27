import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const purge = vi.hoisted(() => vi.fn())
vi.mock('@vercel/functions', () => ({ dangerouslyDeleteByTag: purge }))
import { invalidateBannerCache } from './banner-cache'

describe('invalidateBannerCache', () => {
  beforeEach(() => {
    vi.stubEnv('VERCEL', '1')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    purge.mockReset().mockResolvedValue(undefined)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('deletes every stored copy of the banner', async () => {
    await invalidateBannerCache('b1')
    expect(purge.mock.calls).toEqual([['banner-b1']])
  })

  it.each([
    ['fails', () => Promise.reject(new Error('blip'))],
    ['throws straight away', () => { throw new Error('blip') }],
  ])('tries once more when the purge %s', async (_how, failure) => {
    purge.mockImplementationOnce(failure)
    await invalidateBannerCache('b1')
    expect(purge).toHaveBeenCalledTimes(2)
    expect(console.error).not.toHaveBeenCalled()
  })

  // Saving, switching off and deleting a banner all wait for this.
  it('holds a save up for 6 seconds at most when the CDN never answers', async () => {
    vi.useFakeTimers()
    purge.mockReturnValue(new Promise(() => {}))
    const saved = vi.fn()
    invalidateBannerCache('b1').then(saved)
    await vi.advanceTimersByTimeAsync(6000)
    expect(saved).toHaveBeenCalled()
    expect(purge).toHaveBeenCalledTimes(2)
    expect(console.error).toHaveBeenCalledTimes(1)
  })

  it('never fails the save, however the purge fails', async () => {
    purge.mockRejectedValue(new Error('down'))
    await expect(invalidateBannerCache('b1')).resolves.toBeUndefined()
    expect(purge).toHaveBeenCalledTimes(2)
    purge.mockImplementation(() => { throw new Error('no purge here') })
    await expect(invalidateBannerCache('b1')).resolves.toBeUndefined()
    expect(console.error).toHaveBeenCalledTimes(2)
  })
})
