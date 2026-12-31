import { describe, expect, it } from 'vitest'
import { fakeSupabase } from '@/lib/test-support/fake-supabase'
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

  const team = (ownerPlan: string, member: boolean) => fakeSupabase({
    User: [{ id: 'm1', planTier: 'free', currentTeamId: 't1' }, { id: 'o1', planTier: ownerPlan }],
    Team: [{ id: 't1', owner_id: 'o1' }],
    TeamMember: member ? [{ team_id: 't1', user_id: 'm1', role: 'editor' }] : [],
  }) as any

  it('gives a free team member the team owner plan', async () => {
    expect(await getEffectivePlanTier(team('pro', true), 'm1')).toBe('pro')
  })

  it('uses their own plan when they are not in the team', async () => {
    expect(await getEffectivePlanTier(team('pro', false), 'm1')).toBe('free')
  })

  it('stays free with no team, or when the owner is free', async () => {
    const a = fakeDb({ User: { u1: { planTier: 'free', currentTeamId: null } } })
    expect(await getEffectivePlanTier(a.client, 'u1')).toBe('free')
    expect(await getEffectivePlanTier(team('free', true), 'm1')).toBe('free')
  })

  it('returns free when the user cannot be read', async () => {
    const { client } = fakeDb({})
    expect(await getEffectivePlanTier(client, 'nobody')).toBe('free')
  })
})
