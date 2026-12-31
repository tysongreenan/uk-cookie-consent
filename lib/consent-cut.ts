/** What the server and the page both know about a file of consent records that isn't everything. */

/** One file stops here. A day on the biggest plan has fewer. */
export const MAX_RECORDS = 250_000

/** The last line of such a file. `next` is the moment the file after it starts at. */
export const cutLine = (next: Date): string => `NOT ALL RECORDS: the next file starts at ${next.toISOString()}`

/**
 * Where the next file starts, or null when this one has everything. Only a whole last line
 * counts: a page address with the same words in it is part of a record, which ends otherwise.
 */
export const nextStart = (end: string): string | null =>
  end.match(/\r\nNOT ALL RECORDS: the next file starts at (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)\r\n$/)?.[1] ?? null
