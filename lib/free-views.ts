/**
 * Free-plan banner view counting.
 *
 * A "view" is the banner being shown to a visitor who has not chosen yet
 * (the same moment paid plans record an impression). Returning visitors with a
 * saved choice never see the banner, so they never count.
 *
 * Counting only for now: nothing is switched off when a site passes the limit.
 */

/** Banner views a free account gets per calendar month (UTC). */
export const FREE_VIEW_LIMIT = 500

/**
 * Every view is counted until a banner reaches this many in the month. Past it
 * the site is already well over the limit, so we only hear about 1 view in
 * SAMPLED_VIEW_WEIGHT and add that weight each time. This caps what a busy free
 * site can cost us in requests.
 */
export const FULL_COUNT_UNTIL = FREE_VIEW_LIMIT * 4
export const SAMPLED_VIEW_WEIGHT = 20

export const FREE_VIEW_EVENT = 'view'

/** First day of the UTC month, as YYYY-MM-DD. */
export function viewMonth(now: Date = new Date()): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`
}

/** How many views one counted request stands for, given the month's count so far. */
export function viewWeightFor(viewsThisMonth: number | null | undefined): number {
  return (viewsThisMonth ?? 0) >= FULL_COUNT_UNTIL ? SAMPLED_VIEW_WEIGHT : 1
}

/** Only the two weights the banner script can send are accepted; anything else counts as 1. */
export function safeViewWeight(weight: unknown): number {
  return weight === SAMPLED_VIEW_WEIGHT ? SAMPLED_VIEW_WEIGHT : 1
}

/**
 * Client code baked into banner.js for free owners. Defines _cbCountFreeView(),
 * which sends at most one small request per banner view.
 */
export function buildFreeViewCounterJs(opts: {
  userId: string
  bannerId: string
  weight: number
  trackUrl: string
}): string {
  const weight = safeViewWeight(opts.weight)
  return `
  // Free plan: count banner views (no visitor details are sent)
  function _cbCountFreeView() {
    try {
      var weight = ${weight};
      if (weight > 1 && Math.random() * weight >= 1) return;
      var payload = JSON.stringify({
        userId: ${JSON.stringify(opts.userId)},
        bannerId: ${JSON.stringify(opts.bannerId)},
        events: [{ type: ${JSON.stringify(FREE_VIEW_EVENT)}, weight: weight }]
      });
      var sent = false;
      if (navigator.sendBeacon) {
        sent = navigator.sendBeacon(${JSON.stringify(opts.trackUrl)}, new Blob([payload], { type: 'text/plain' }));
      }
      if (!sent) {
        var xhr = new XMLHttpRequest();
        xhr.open('POST', ${JSON.stringify(opts.trackUrl)}, true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.send(payload);
      }
    } catch (e) {}
  }
`
}
