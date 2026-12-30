/**
 * One cell of a CSV file. Text that a spreadsheet would run as a formula gets an apostrophe
 * in front, which makes it plain text: page addresses and banner names come from other people.
 */
export function csvCell(value: string | null | undefined): string {
  const text = value ?? ''
  const safe = /^\s*[=+\-@|%\uFF1D\uFF0B\uFF0D\uFF20]|^[\t\r\n]/.test(text) ? `'${text}` : text
  return /[",;\t\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export const csvRow = (cells: (string | null | undefined)[]): string => `${cells.map(csvCell).join(',')}\r\n`
