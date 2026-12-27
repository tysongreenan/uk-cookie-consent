import { markHasEverCreatedBanner, readHasEverCreatedBanner } from './banner-lifetime'
import { markInstallPending } from './install-snippet'

/**
 * A banner was just made here. Only an account's first one asks to be installed next:
 * someone making another already knows where the code goes.
 */
export function noteBannerMade(userId: string | null | undefined, bannerId: string): void {
  // Without an account there is no telling a first banner from a tenth.
  if (!userId) return
  if (!readHasEverCreatedBanner(userId)) markInstallPending(bannerId)
  markHasEverCreatedBanner(userId)
}
