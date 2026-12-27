import { describe, expect, it } from 'vitest'
import { getEffectivePlanTier } from './effective-plan'

function fakeDb(tables: Record<string, Record<string, any>>) {
  const calls: string[] = []
  const client: any = {
    from: (table: string) => {
      calls.push(table)
      let id: string
      const q: any = {
        select: () => q,
        eq: (_c: string, v: string) => { id = v; return q },
        single: async () => {
          const row = tables[table]?.[id]
          return row ? { data: row, error: null } : { data: null, error: { message: 'none' } }
        },
      }
      return q
    },
  }
  return { client, calls }
}

describe('getEffectivePlanTier', () => {
  it('uses own paid plan with a single query', async () => {
    const { client, calls } = fakeDb({ User: { u1: { planTier: 'pro', currentTeamId: 't1' } } })
    expect(await getEffectivePlanTier(client, 'u1')).toBe('pro')
    expect(calls).toEqual(['User'])
  })

  it('gives a free team member the team owner plan', async () => {
    const { client } = fakeDb({
      User: { m1: { planTier: 'free', currentTeamId: 't1' }, o1: { planTier: 'pro' } },
      Team: { t1: { owner_id: 'o1' } },
    })
    expect(await getEffectivePlanTier(client, 'm1')).toBe('pro')
  })

  it('stays free with no team, or when the owner is free', async () => {
    const a = fakeDb({ User: { u1: { planTier: 'free', currentTeamId: null } } })
    expect(await getEffectivePlanTier(a.client, 'u1')).toBe('free')
    const b = fakeDb({
      User: { m1: { planTier: 'free', currentTeamId: 't1' }, o1: { planTier: 'free' } },
      Team: { t1: { owner_id: 'o1' } },
    })
    expect(await getEffectivePlanTier(b.client, 'm1')).toBe('free')
  })

  it('returns free when the user cannot be read', async () => {
    const { client } = fakeDb({})
    expect(await getEffectivePlanTier(client, 'nobody')).toBe('free')
  })
})
