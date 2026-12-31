import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({}) }))

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const files = (dir: string): string[] =>
  fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]))

// Mistakes that pass every other check here and only show up on the live site.
describe('live setup', () => {
  // Vercel can't reach the address Prisma uses, so whatever uses it always fails. Use supabase-js instead.
  it('no feature uses Prisma', () => {
    const users = ['app', 'lib', 'components'].flatMap(files)
      .filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith('.test.ts'))
      .filter((f) => /from ['"](@prisma\/client|@\/lib\/prisma)['"]/.test(fs.readFileSync(path.join(root, f), 'utf8')))
    expect(users).toEqual([])
  })

  // Vercel uses the first pattern that matches a file, so a broad one near the top hides the rest.
  it('every time limit in vercel.json reaches the route it names', () => {
    const patterns = Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8')).functions)
    const matches = (pattern: string, file: string) =>
      new RegExp(`^${pattern.split(/(\*\*\/|\*)/).map((part) => (part === '**/' ? '(?:.+/)?' : part === '*' ? '[^/]*' : part.replace(/[.[\]]/g, '\\$&'))).join('')}$`).test(file)
    const routes = files('app/api')
    for (const pattern of patterns) {
      const own = routes.filter((f) => matches(pattern, f))
      expect(own.length, `${pattern} matches no file`).toBeGreaterThan(0)
      if (pattern.includes('**')) continue
      for (const f of own) expect(patterns.find((p) => matches(p, f)), f).toBe(pattern)
    }
  })

  // Every build is paid for. A branch builds if any rule that matches it says true.
  it('Vercel builds develop and no other branch', () => {
    const { git } = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'))
    expect(git.deploymentEnabled).toEqual({ develop: true, '**': false })
  })

  // Without these settings the job fails, or says it worked when it didn't.
  it('the newest version of the monthly consent table function runs as its owner', () => {
    const define = /CREATE (?:OR REPLACE )?FUNCTION (?:public\.)?create_consent_records_partition\b([\s\S]*?)AS \$/i
    const newest = files('supabase/migrations').sort().map((f) => fs.readFileSync(path.join(root, f), 'utf8')).filter((sql) => define.test(sql)).pop()!
    const settings = newest.match(define)![1]
    expect(settings).toMatch(/SECURITY DEFINER/i)
    // The older months start at midnight UTC. Another time zone would leave a gap of some hours.
    expect(settings).toMatch(/SET timezone = 'UTC'/i)
    // A table that only has the right name takes no records. The job must not call that done.
    expect(newest).toMatch(/pg_inherits[\s\S]*inhparent = 'public\.consent_records'::regclass/)
    expect(newest).toMatch(/REVOKE ALL ON FUNCTION public\.create_consent_records_partition\(date\) FROM PUBLIC, anon, authenticated/i)
  })

  it('the monthly consent table job never gets a cached answer from the database', async () => {
    expect((await import('../app/api/cron/consent-partitions/route')).fetchCache).toBe('force-no-store')
  })
})
