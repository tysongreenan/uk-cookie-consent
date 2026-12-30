/**
 * Refreshes data/busy-sites.bin, the list behind "Analyze your web traffic" on /pricing.
 *
 *   node scripts/update-busy-sites.mjs
 *
 * Source: the public CrUX dataset by Google (CC BY 4.0), ranked by page loads in Chrome,
 * from the monthly copy at github.com/zakird/crux-top-lists. Once or twice a year is plenty.
 * Nobody's domain is sent anywhere: the whole list comes here and is searched here.
 * What the groups mean in views: docs/traffic-estimate.md.
 *
 * The file is eight runs of sorted 4-byte hashes, each after its length in bytes (4 bytes):
 * one run per size group, busiest first, then the names that only host other people's sites.
 */
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const LIST = 'https://raw.githubusercontent.com/zakird/crux-top-lists/main/data/global/current.csv.gz'
const SUFFIXES = 'https://publicsuffix.org/list/public_suffix_list.dat'
const GROUPS = [1_000, 5_000, 10_000, 50_000, 100_000, 500_000, 1_000_000]
/** This many listed addresses under one name means it hosts other people's sites, or is so big that its parts say nothing. */
const MANY = 20
/** Hosts with fewer than that, which the public suffix list leaves out too. */
const MORE_HOSTS = [
  'wordpress.com', 'squarespace.com', 'weebly.com', 'weeblysite.com', 'wix.com', 'etsy.com', 'substack.com', 'tumblr.com',
  'fandom.com', 'strikingly.com', 'mystrikingly.com', 'bigcartel.com', 'mybigcommerce.com', 'jimdosite.com', 'jimdofree.com',
  'godaddysites.com', 'livejournal.com', 'tistory.com', 'medium.com', 'itch.io', 'yupoo.com', 'sharepoint.com', 'atlassian.net',
  'zendesk.com', 'instructure.com', 'sites.google.com', 'mykajabi.com', 'bandcamp.com', 'tilda.ws', 'jouwweb.nl', 'mitiendanube.com',
  'company.site', 'hostingersite.com', 'webador.com', 'thinkific.com', 'teachable.com', 'neocities.org', 'site.com', 'my.site.com',
  'webnode.page', 'site123.me', 'podia.com', 'ghost.io', 'gumroad.com', 'beehiiv.com', 'over-blog.com', 'canalblog.com',
]

async function get(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  return Buffer.from(await response.arrayBuffer())
}
const [csv, dat] = await Promise.all([get(LIST), get(SUFFIXES)])

const lines = dat.toString('utf8').split('\n').map((line) => line.trim())
const rulesIn = (part) => part.filter((line) => line && !line.startsWith('//'))
const rules = new Set([...rulesIn(lines), ...MORE_HOSTS])
// Endings like gov.uk are listed as sites themselves, so they count as hosts as well.
const hosts = new Set([...rules].filter((rule) => !rule.startsWith('!')).map((rule) => rule.replace(/^\*\./, '')).filter((rule) => rule.includes('.')))

/** "shop.brand.co.uk" -> "brand.co.uk", and "name.myshopify.com" stays as it is. */
function ownName(host) {
  const parts = host.split('.')
  for (let i = 0; i < parts.length; i++) {
    const rest = parts.slice(i).join('.')
    if (rules.has(`!${rest}`)) return rest
    if (rules.has(rest) || rules.has(`*.${parts.slice(i + 1).join('.')}`)) return parts.slice(Math.max(0, i - 1)).join('.')
  }
  return parts.slice(-2).join('.')
}

const byHost = new Map()
const byName = new Map()
const addresses = new Map()
const keep = (map, key, rank) => map.set(key, Math.min(map.get(key) ?? Infinity, rank))
for (const line of gunzipSync(csv).toString('utf8').split('\n').slice(1)) {
  const [origin, rank] = line.split(',')
  if (!origin) continue
  if (!GROUPS.includes(Number(rank))) throw new Error(`The list has a new size group: ${rank}`)
  const host = origin.replace(/^https?:\/\//, '').replace(/:\d+$/, '').replace(/^www\./, '')
  keep(byHost, host, Number(rank))
  keep(byName, ownName(host), Number(rank))
  addresses.set(ownName(host), (addresses.get(ownName(host)) ?? 0) + 1)
}
for (const [name, count] of addresses) if (count >= MANY) hosts.add(name)
if (byName.size < 500_000) throw new Error(`Only ${byName.size} sites in the list, so it is not written.`)
// A company's name counts as its busiest address. Other addresses are only kept when
// the lookup wouldn't find that size through the name: it differs, or the name is a host.
const sites = new Map(byName)
for (const [host, rank] of byHost) if (!byName.has(host) && (byName.get(ownName(host)) !== rank || hosts.has(ownName(host)))) sites.set(host, rank)

const run = (names) => {
  const hashes = Buffer.concat(names.map((name) => createHash('sha256').update(name).digest().subarray(0, 4)).sort(Buffer.compare))
  const length = Buffer.alloc(4)
  length.writeUInt32BE(hashes.length)
  return Buffer.concat([length, hashes])
}
const inGroup = new Map(GROUPS.map((group) => [group, []]))
for (const [name, rank] of sites) inGroup.get(rank).push(name)
const file = Buffer.concat([...GROUPS.map((group) => run(inGroup.get(group))), run([...hosts])])
mkdirSync('data', { recursive: true })
writeFileSync('data/busy-sites.bin', file)
console.log(`Written: ${sites.size} names, ${hosts.size} hosts, ${(file.length / 1e6).toFixed(1)} MB.`)
