import { createHash } from 'crypto'
import { readFileSync } from 'fs'
import { join } from 'path'
import { SIZE_GROUPS, type SizeGroup } from '@/lib/traffic-estimate'

/** Hash length in data/busy-sites.bin. Written by scripts/update-busy-sites.mjs. */
const SIZE = 4

let list: { groups: Buffer[]; hosts: Buffer } | null = null
function load() {
  if (list) return list
  const file = readFileSync(join(process.cwd(), 'data/busy-sites.bin'))
  const runs: Buffer[] = []
  for (let at = 0; at < file.length; ) {
    const end = at + 4 + file.readUInt32BE(at)
    runs.push(file.subarray(at + 4, end))
    at = end
  }
  return (list = { groups: runs.slice(0, SIZE_GROUPS.length), hosts: runs[SIZE_GROUPS.length] })
}

function has(run: Buffer, hash: Buffer): boolean {
  let low = 0
  let high = run.length / SIZE - 1
  while (low <= high) {
    const middle = (low + high) >> 1
    const order = hash.compare(run, middle * SIZE, (middle + 1) * SIZE)
    if (order === 0) return true
    if (order < 0) high = middle - 1
    else low = middle + 1
  }
  return false
}

/**
 * The size group a site is in: 50_000 means one of the world's 50,000 busiest. Null when it
 * isn't in the list. Looked up in our own file; the domain goes nowhere.
 *
 * "blog.brand.com" counts as "brand.com" when it isn't listed itself. A shop on
 * "name.myshopify.com" or a council on "name.gov.uk" doesn't count as its host.
 */
export function siteSize(domain: string): SizeGroup | null {
  // A page on somebody else's site: see cleanDomain.
  if (domain.includes('/')) return null
  const { groups, hosts } = load()
  for (let name = domain; name.includes('.'); name = name.slice(name.indexOf('.') + 1)) {
    const hash = createHash('sha256').update(name).digest().subarray(0, SIZE)
    if (name !== domain && has(hosts, hash)) return null
    const group = groups.findIndex((run) => has(run, hash))
    if (group >= 0) return SIZE_GROUPS[group]
  }
  return null
}
