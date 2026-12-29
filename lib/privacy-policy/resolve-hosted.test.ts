import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Answer = { data: unknown; error: { message: string } | null }

// One answer per lookup, in the order the code asks: slug, id, previous slugs.
let answers: Answer[] = []

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: () => {
      const query: Record<string, unknown> = {}
      for (const step of ['select', 'eq', 'contains', 'limit']) query[step] = () => query
      query.maybeSingle = async () => answers.shift()
      return query
    },
  }),
}))

import { resolvePublishedPolicy } from './resolve-hosted'

const nothing: Answer = { data: null, error: null }
const down: Answer = { data: null, error: { message: 'connection refused' } }

describe('looking up a hosted policy', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://local.test')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'made-up')
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('says missing when every lookup answered and nothing matched', async () => {
    answers = [nothing, nothing, nothing]
    await expect(resolvePublishedPolicy('nobody')).resolves.toEqual({ kind: 'missing' })
  })

  it('does not say missing when the database is down', async () => {
    answers = [down, down, down]
    await expect(resolvePublishedPolicy('olive-shop')).rejects.toThrow('lookup failed')
  })

  // Some of these characters make the database refuse the last lookup, and "{}" matches every policy.
  it('says missing without asking when the address cannot belong to a policy', async () => {
    answers = []
    for (const key of ['a{b', '{}', 'a"b', 'a\\b', 'a,b', 'wp-login.php', '../x', ' ']) {
      await expect(resolvePublishedPolicy(key)).resolves.toEqual({ kind: 'missing' })
    }
  })

  it('still finds a policy by id when only the slug lookup failed', async () => {
    const policy = { id: 'pol-1', slug: null, language: 'en' }
    answers = [down, { data: policy, error: null }]
    await expect(resolvePublishedPolicy('pol-1')).resolves.toEqual({ kind: 'found', policy })
  })
})
