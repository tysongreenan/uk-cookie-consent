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
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('deletes every stored copy of the banner', async () => {
    await invalidateBannerCache('b1')
    expect(purge.mock.calls).toEqual([['banner-b1']])
  })

  it('tries once more when the purge fails', async () => {
    purge.mockRejectedValueOnce(new Error('blip'))
    await invalidateBannerCache('b1')
    expect(purge).toHaveBeenCalledTimes(2)
    expect(console.error).not.toHaveBeenCalled()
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
