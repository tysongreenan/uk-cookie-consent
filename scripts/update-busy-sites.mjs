/**
 * Refreshes data/busy-sites.bin, the list behind "Analyze your web traffic" on /pricing.
 *
 *   node scripts/update-busy-sites.mjs
 *
 * Source: the public CrUX dataset by Google (CC BY 4.0), ranked by page loads in Chrome,
 * from the monthly copy at github.com/zakird/crux-top-lists. Once or twice a year is plenty.
 * Nobody's domain is sent anywhere: the whole list comes here and is searched here.
 *
 * The file is two sorted runs of 6-byte hashes: sites in the top 10,000, then the rest of the
 * top 100,000. It starts with the length of the first run (4 bytes).
 */
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const SOURCE = 'https://raw.githubusercontent.com/zakird/crux-top-lists/main/data/global/current.csv.gz'
const response = await fetch(SOURCE)
if (!response.ok) throw new Error(`${SOURCE} answered ${response.status}`)
const best = new Map()
for (const line of gunzipSync(Buffer.from(await response.arrayBuffer())).toString('utf8').split('\n').slice(1)) {
  const [origin, rank] = line.split(',')
  if (!origin || Number(rank) > 100_000) continue
  const host = new URL(origin).hostname.replace(/^(www|m)\./, '')
  best.set(host, Math.min(best.get(host) ?? Infinity, Number(rank)))
}
if (best.size < 50_000) throw new Error(`Only ${best.size} sites in the list, so it is not written.`)
const run = (test) => Buffer.concat(
  [...best].filter(([, rank]) => test(rank)).map(([host]) => createHash('sha256').update(host).digest().subarray(0, 6)).sort(Buffer.compare),
)
const top = run((rank) => rank <= 10_000)
const rest = run((rank) => rank > 10_000)
const start = Buffer.alloc(4)
start.writeUInt32BE(top.length)
mkdirSync('data', { recursive: true })
writeFileSync('data/busy-sites.bin', Buffer.concat([start, top, rest]))
console.log(`Written: ${top.length / 6} sites in the top 10,000 and ${rest.length / 6} more in the top 100,000.`)
