/** Settings display: cb_abcdefgh → cb_••••efgh. Raw secret is never stored. */
export function maskDeveloperKeyPrefix(prefix: string): string {
  if (!prefix.startsWith('cb_') || prefix.length < 7) return 'cb_••••'
  return `cb_••••${prefix.slice(-4)}`
}
