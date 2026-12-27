import type Stripe from 'stripe'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteAccount } from './delete-account'

type Row = Record<string, unknown>

/** Everything that changed, in order: 'cancel sub_1', 'delete User', 'clear banner-1'. */
let steps: string[]
let tables: Record<string, Row[]>
/** Database calls that should fail, like 'select User'. */
let broken: string[]

/** A made-up database that filters like the real one. */
const database = {
  from(table: string) {
    const filters: ((row: Row) => boolean)[] = []
    let kind = 'select'
    let one = false
    const run = () => {
      if (broken.includes(`${kind} ${table}`)) return { data: null, error: { message: 'down' } }
      const rows = (tables[table] ?? []).filter((row) => filters.every((matches) => matches(row)))
      if (kind === 'delete') {
        steps.push(`delete ${table}`)
        tables[table] = (tables[table] ?? []).filter((row) => !rows.includes(row))
        return { data: null, error: null }
      }
      if (!one) return { data: rows, error: null }
      return rows.length === 1
        ? { data: rows[0], error: null }
        : { data: null, error: { message: 'not exactly one row' } }
    }
    const query = {
      select: () => query,
      delete: () => ((kind = 'delete'), query),
      eq: (column: string, value: unknown) => (filters.push((row) => row[column] === value), query),
      neq: (column: string, value: unknown) => (filters.push((row) => row[column] !== value), query),
      in: (column: string, values: unknown[]) => (
        filters.push((row) => values.includes(row[column])), query
      ),
      limit: () => query,
      single: () => ((one = true), query),
      then: (done: (result: unknown) => void) => done(run()),
    }
    return query
  },
}

const retrieve = vi.fn()
const cancel = vi.fn()
const getStripe = vi.fn()

const deleteAs = (userId: string) =>
  deleteAccount(database as never, userId, {
    getStripe,
    clearBannerCache: async (bannerId) => void steps.push(`clear ${bannerId}`),
  })

const ids = (table: string) => tables[table].map((row) => row.id)

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  steps = []
  broken = []
  // Olive pays and owns a workspace that Max is in. Solo pays and works alone.
  tables = {
    User: [
      { id: 'olive', stripeSubscriptionId: 'sub_olive' },
      { id: 'max', stripeSubscriptionId: null },
      { id: 'solo', stripeSubscriptionId: 'sub_solo' },
    ],
    Team: [
      { id: 'team-olive', owner_id: 'olive' },
      { id: 'team-solo', owner_id: 'solo' },
    ],
    TeamMember: [
      { team_id: 'team-olive', user_id: 'olive' },
      { team_id: 'team-olive', user_id: 'max' },
      { team_id: 'team-solo', user_id: 'solo' },
    ],
    SimpleBanners: [
      { id: 'banner-olive', userId: 'olive' },
      { id: 'banner-max', userId: 'max' },
      { id: 'banner-solo-1', userId: 'solo' },
      { id: 'banner-solo-2', userId: 'solo' },
    ],
  }
  retrieve.mockReset().mockResolvedValue({ status: 'active' })
  cancel.mockReset().mockImplementation(async (id: string) => void steps.push(`cancel ${id}`))
  getStripe.mockReset().mockReturnValue({
    subscriptions: { retrieve, cancel },
  } as unknown as Stripe)
})

describe('deleteAccount', () => {
  it('cancels the plan first, then deletes the banners and the account', async () => {
    await expect(deleteAs('solo')).resolves.toEqual({})
    expect(steps[0]).toBe('cancel sub_solo')
    expect(steps[1]).toBe('delete SimpleBanners')
    expect(steps).toContain('delete User')
    expect(ids('User')).toEqual(['olive', 'max'])
    expect(ids('SimpleBanners')).toEqual(['banner-olive', 'banner-max'])
  })

  it.each(['trialing', 'past_due', 'unpaid', 'paused', 'incomplete'])(
    'cancels a plan that is %s, because it could still be charged',
    async (status) => {
      retrieve.mockResolvedValue({ status })
      await expect(deleteAs('solo')).resolves.toEqual({})
      expect(steps[0]).toBe('cancel sub_solo')
    },
  )

  it("leaves the owner's plan alone when a teammate deletes their account", async () => {
    await expect(deleteAs('max')).resolves.toEqual({})
    expect(getStripe).not.toHaveBeenCalled()
    expect(ids('User')).toEqual(['olive', 'solo'])
    expect(ids('SimpleBanners')).not.toContain('banner-max')
    expect(ids('SimpleBanners')).toContain('banner-olive')
  })

  it('cancels only their own plan when a teammate pays for one too', async () => {
    tables.User[1].stripeSubscriptionId = 'sub_max'
    await expect(deleteAs('max')).resolves.toEqual({})
    expect(retrieve.mock.calls).toEqual([['sub_max']])
    expect(cancel.mock.calls).toEqual([['sub_max']])
  })

  it.each([
    ['the Stripe key is missing', () => getStripe.mockImplementation(() => { throw new Error('no key') })],
    ['Stripe does not answer', () => retrieve.mockRejectedValue(new Error('timeout'))],
    ['Stripe refuses to cancel', () => cancel.mockRejectedValue(new Error('refused'))],
  ])('deletes nothing when %s', async (_, breakStripe) => {
    breakStripe()
    const result = await deleteAs('solo')
    expect(result.status).toBe(502)
    expect(result.error).toContain('nothing was deleted')
    expect(steps).toEqual([])
  })

  it.each(['canceled', 'incomplete_expired'])(
    'deletes the account without cancelling when the plan is already %s',
    async (status) => {
      retrieve.mockResolvedValue({ status })
      await expect(deleteAs('solo')).resolves.toEqual({})
      expect(cancel).not.toHaveBeenCalled()
      expect(ids('User')).not.toContain('solo')
    },
  )

  it('never calls Stripe for someone without a subscription', async () => {
    tables.User[2].stripeSubscriptionId = null
    await expect(deleteAs('solo')).resolves.toEqual({})
    expect(getStripe).not.toHaveBeenCalled()
    expect(ids('User')).not.toContain('solo')
  })

  it('stops an owner who still has other people in the workspace', async () => {
    const result = await deleteAs('olive')
    expect(result.status).toBe(409)
    expect(result.error).toContain('Team Settings')
    expect(getStripe).not.toHaveBeenCalled()
    expect(steps).toEqual([])
  })

  it.each(['User', 'Team', 'TeamMember', 'SimpleBanners'])(
    'changes nothing when looking in %s fails',
    async (table) => {
      broken = [`select ${table}`]
      const result = await deleteAs('solo')
      expect(result.status).toBe(500)
      expect(result.error).toContain('nothing was deleted')
      expect(getStripe).not.toHaveBeenCalled()
      expect(steps).toEqual([])
    },
  )

  it.each([
    ['everything worked', []],
    ['the account could not be deleted', ['delete User']],
  ])('clears the saved copy of every deleted banner when %s', async (_, failures) => {
    broken = failures
    await deleteAs('solo')
    expect(steps.filter((step) => step.startsWith('clear'))).toEqual([
      'clear banner-solo-1',
      'clear banner-solo-2',
    ])
  })

  it('says the plan is cancelled when deleting fails after that', async () => {
    broken = ['delete User']
    const result = await deleteAs('solo')
    expect(result.status).toBe(500)
    expect(result.error).toContain('Your plan is cancelled')
  })
})
