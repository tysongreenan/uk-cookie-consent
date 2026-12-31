/** What a spreadsheet takes for the start of a formula, the full-width forms included. */
const FORMULA = '[=+\\-@|%\\uFF1D\\uFF0B\\uFF0D\\uFF20]'
// Excel splits on semicolons or tabs in some countries, so a formula can also start after one of those.
const STARTS = new RegExp(`(^|[,;\\t\\r\\n])(?=[\\s"]*${FORMULA})|^(?=[\\t\\r\\n])`, 'g')

/**
 * One cell of a CSV file. Text that a spreadsheet would run as a formula gets an apostrophe
 * in front, which makes it plain text: page addresses and banner names come from other people.
 */
export function csvCell(value: string | null | undefined): string {
  const safe = (value ?? '').replace(STARTS, "$1'")
  return /[",;\t\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export const csvRow = (cells: (string | null | undefined)[]): string => `${cells.map(csvCell).join(',')}\r\n`
