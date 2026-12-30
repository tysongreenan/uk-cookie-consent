import { createHash } from 'crypto'
import { readFileSync } from 'fs'
import { join } from 'path'

/** Hash length in data/busy-sites.bin. Written by scripts/update-busy-sites.mjs. */
const SIZE = 6

let list: { top: Buffer; rest: Buffer } | null = null
function load() {
  if (list) return list
  const file = readFileSync(join(process.cwd(), 'data/busy-sites.bin'))
  const topEnds = 4 + file.readUInt32BE(0)
  return (list = { top: file.subarray(4, topEnds), rest: file.subarray(topEnds) })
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

/** 'top': one of the world's 10,000 busiest sites. 'busy': one of the 100,000 busiest. Looked up in our own file; the domain goes nowhere. */
export function siteSize(domain: string): 'top' | 'busy' | null {
  const { top, rest } = load()
  const hash = createHash('sha256').update(domain).digest().subarray(0, SIZE)
  return has(top, hash) ? 'top' : has(rest, hash) ? 'busy' : null
}
