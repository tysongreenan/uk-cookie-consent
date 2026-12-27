import { markHasEverCreatedBanner, readHasEverCreatedBanner } from './banner-lifetime'
import { markInstallPending } from './install-snippet'

/**
 * A banner was just made here. Only an account's first one asks to be installed next:
 * someone making another already knows where the code goes. `isFirst` is what the server said,
 * if it did: a browser that has never seen the account can't tell. Either one can rule it out.
 */
export function noteBannerMade(userId: string | null | undefined, bannerId: string, isFirst?: boolean): void {
  // Without an account there is no telling a first banner from a tenth.
  if (!userId) return
  if (isFirst !== false && !readHasEverCreatedBanner(userId)) markInstallPending(bannerId)
  markHasEverCreatedBanner(userId)
}
