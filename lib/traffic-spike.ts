/**
 * Spots a banner getting a flood of views that looks like a bot: views far above that banner's
 * own normal level, while accept and reject choices did not rise with them. A real busy day
 * (a sale) lifts both. Works from the daily totals in banner_stats, so dates are UTC days.
 */

/** Views must be at least this many times the banner's normal level. */
export const SPIKE_RATIO = 3
/** ...and at least this many views above it, so small sites never trigger. */
export const MIN_EXTRA_VIEWS = 50_000
/** Real visitors choose: at least this share of the extra views must show up as extra choices. */
export const MIN_EXTRA_CHOICE_SHARE = 0.01
/** Normal is the median of the days with views in this many days before the one checked. */
export const HISTORY_DAYS = 14
/** A banner with fewer days of history than this has no normal level yet. */
export const MIN_HISTORY_DAYS = 7
/** Early in the day, compare against at least this much of a normal day: traffic isn't even. */
export const MIN_DAY_FRACTION = 0.25

export type Day = { date: string; views: number; choices: number }

export type Spike = {
  /** The UTC day that is over the line: today (still running) or yesterday. */
  date: string
  isToday: boolean
  views: number
  choices: number
  /** Normal for the same length of time. */
  normalViews: number
  normalChoices: number
  /** First day of the unbroken run of days far above normal. */
  since: string
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
}

const median = (values: number[]) => {
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

/** The banner's normal full day before `date`, or null when it hasn't been around long enough. */
export function normalDay(days: Day[], date: string): { views: number; choices: number } | null {
  const from = addDays(date, -HISTORY_DAYS)
  const history = days.filter((d) => d.date >= from && d.date < date && d.views > 0)
  if (history.length < MIN_HISTORY_DAYS) return null
  return { views: median(history.map((d) => d.views)), choices: median(history.map((d) => d.choices)) }
}

/** `fraction` is how much of `date` has passed: 1 for a finished day. */
export function checkDay(days: Day[], date: string, fraction: number, minExtraViews = MIN_EXTRA_VIEWS): Omit<Spike, 'isToday' | 'since'> & { normalDayViews: number } | null {
  const normal = normalDay(days, date)
  const day = days.find((d) => d.date === date)
  if (!normal || !day) return null
  const normalViews = normal.views * fraction
  const normalChoices = normal.choices * fraction
  const viewsRatio = day.views / normalViews
  if (viewsRatio < SPIKE_RATIO || day.views - normalViews < minExtraViews) return null
  // Choices rose at least half as much as views did: people are really there. The second test
  // stops a banner with hardly any choices being cleared by a handful of them.
  const rose = day.choices / Math.max(normalChoices, 1) >= viewsRatio / 2
  if (rose && day.choices - normalChoices >= (day.views - normalViews) * MIN_EXTRA_CHOICE_SHARE) return null
  return { date, views: day.views, choices: day.choices, normalViews, normalChoices, normalDayViews: normal.views }
}

export function findSpike(days: Day[], now: Date): Spike | null {
  const today = now.toISOString().slice(0, 10)
  const elapsed = (now.getTime() - Date.parse(`${today}T00:00:00Z`)) / 86_400_000
  const todays = checkDay(days, today, Math.max(elapsed, MIN_DAY_FRACTION))
  // Yesterday catches a flood that started too late in the day to show while it was running.
  const found = todays ?? checkDay(days, addDays(today, -1), 1)
  if (!found) return null
  const { normalDayViews, ...spike } = found
  let since = spike.date
  while (days.some((d) => d.date === addDays(since, -1) && d.views >= normalDayViews * SPIKE_RATIO)) {
    since = addDays(since, -1)
  }
  return { ...spike, isToday: !!todays, since }
}
