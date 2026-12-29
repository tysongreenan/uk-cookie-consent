import { readdirSync, readFileSync } from 'node:fs'
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

let answer: { data: number | null; error: { message: string } | null }
const calls: string[] = []
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    rpc: async (name: string) => {
      calls.push(name)
      return answer
    },
  }),
}))

const run = async (authorization?: string) => {
  const { GET } = await import('./route')
  const res = await GET(new NextRequest('https://x/api/cron/cleanup-rate-limits', { headers: authorization ? { authorization } : {} }))
  return { status: res.status, body: await res.json() }
}

describe('daily clean-up of the rate limit counters', () => {
  beforeEach(() => {
    calls.length = 0
    answer = { data: 3, error: null }
    Object.assign(process.env, { CRON_SECRET: 's3cret', NEXT_PUBLIC_SUPABASE_URL: 'https://s', SUPABASE_SERVICE_ROLE_KEY: 'k' })
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('deletes the old counters and says how many', async () => {
    expect(await run('Bearer s3cret')).toEqual({ status: 200, body: { success: true, deleted: 3 } })
    expect(calls).toEqual(['cleanup_rate_limit_buckets'])
  })

  it('refuses without the secret, and with a wrong one', async () => {
    for (const header of [undefined, 'Bearer nope', 'Bearer ', 's3cret']) expect((await run(header)).status).toBe(401)
    expect(calls).toEqual([])
  })

  it('refuses everybody when the secret is not set', async () => {
    delete process.env.CRON_SECRET
    expect((await run('Bearer undefined')).status).toBe(401)
    process.env.CRON_SECRET = ''
    expect((await run('Bearer ')).status).toBe(401)
    expect(calls).toEqual([])
  })

  it('answers 500 when the database fails, so the run shows up as failed', async () => {
    answer = { data: null, error: { message: 'timeout' } }
    expect(await run('Bearer s3cret')).toEqual({ status: 500, body: { error: 'Cleanup failed' } })
  })

  // A saved answer would report success and delete nothing.
  it('never uses a saved database answer', async () => {
    expect((await import('./route')).fetchCache).toBe('force-no-store')
    expect((await import('../cleanup-audit-log/route')).fetchCache).toBe('force-no-store')
  })

  // The data request report tells people "up to 2 days". That only holds with a run every day.
  it('runs every day', () => {
    const { crons } = JSON.parse(readFileSync('vercel.json', 'utf8')) as { crons: { path: string; schedule: string }[] }
    expect(crons.find((c) => c.path === '/api/cron/cleanup-rate-limits')?.schedule).toMatch(/^\d+ \d+ \* \* \*$/)
  })

  // A longer limit would lose counters it still needs. To add one, keep the counters longer in a new migration
  // and change "up to 2 days" in the data request report.
  it('keeps the counters at least as long as the longest limit in the app', () => {
    const cleanup = readdirSync('supabase/migrations')
      .sort()
      .map((file) => readFileSync(`supabase/migrations/${file}`, 'utf8'))
      .filter((sql) => /FUNCTION public\.cleanup_rate_limit_buckets\(\)\s+RETURNS/.test(sql))
      .at(-1)
    const hoursKept = Number(cleanup?.match(/window_start < now\(\) - interval '(\d+) hours'/)?.[1])

    const limits = ['app', 'lib'].flatMap((dir) =>
      readdirSync(dir, { recursive: true })
        .map((file) => `${dir}/${file}`)
        .filter((file) => /\.tsx?$/.test(file) && !file.includes('.test.'))
        .flatMap((file) =>
          readFileSync(file, 'utf8')
            .split('= new RateLimit(')
            .slice(1)
            .map((options) => ({ file, windowMs: options.match(/^\{[^}]*?\bwindowMs: (\d+(?: \* \d+)*),/)?.[1] }))
        )
    )

    expect(limits).not.toEqual([])
    for (const { file, windowMs } of limits) {
      expect(windowMs, `${file}: write windowMs as numbers, like 60 * 60 * 1000`).toBeDefined()
      const hours = windowMs!.split(' * ').reduce((total, n) => total * Number(n), 1) / (60 * 60 * 1000)
      expect(hours, `${file}: hours this limit looks back`).toBeLessThanOrEqual(hoursKept)
    }
  })
})
