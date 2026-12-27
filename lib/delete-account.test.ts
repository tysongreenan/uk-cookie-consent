import type Stripe from 'stripe'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteAccount } from './delete-account'

type Row = Record<string, unknown>

/** Everything that changed, in order: 'cancel sub_1', 'delete User', 'clear banner-1'. */
let steps: string[]
let tables: Record<string, Row[]>
/** Database calls that should fail, like 'select User' or 'select TeamMember team_id'. */
let broken: string[]

/** A made-up database that filters like the real one. */
const database = {
  from(table: string) {
    const filters: ((row: Row) => boolean)[] = []
    let kind = 'select'
    let columns = ''
    let one = false
    let patch: Row = {}
    const run = () => {
      const rows = (tables[table] ?? []).filter((row) => filters.every((matches) => matches(row)))
      // A trigger that breaks updates only runs when there is a row to update.
      const fails =
        [`${kind} ${table}`, `${kind} ${table} ${columns}`].some((call) => broken.includes(call)) &&
        (kind !== 'update' || rows.length > 0)
      if (fails) return { data: null, error: { message: 'down' } }
      if (kind === 'delete') {
        // Deleting an account also updates every membership it invited, and the real database
        // may do that before it removes the person's own memberships.
        const updates = tables.TeamMember.some(
          (member) => table === 'User' && rows.some((row) => row.id === member.invited_by),
        )
        if (updates && broken.includes('update TeamMember')) {
          return { data: null, error: { message: 'down' } }
        }
        steps.push(`delete ${table}`)
        tables[table] = (tables[table] ?? []).filter((row) => !rows.includes(row))
        return { data: null, error: null }
      }
      if (kind === 'update') {
        if (rows.length > 0) steps.push(`update ${table}`)
        rows.forEach((row) => Object.assign(row, patch))
        return { data: null, error: null }
      }
      return { data: one ? rows[0] ?? null : rows, error: null }
    }
    const query = {
      select: (wanted: string) => ((columns = wanted), query),
      delete: () => ((kind = 'delete'), query),
      update: (values: Row) => ((kind = 'update'), (patch = values), query),
      eq: (column: string, value: unknown) => (filters.push((row) => row[column] === value), query),
      neq: (column: string, value: unknown) => (filters.push((row) => row[column] !== value), query),
      in: (column: string, values: unknown[]) => (
        filters.push((row) => values.includes(row[column])), query
      ),
      limit: () => query,
      maybeSingle: () => ((one = true), query),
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
const user = (id: string) => tables.User.find((row) => row.id === id)!
const withoutBanners = (userId: string) => {
  tables.SimpleBanners = tables.SimpleBanners.filter((row) => row.userId !== userId)
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  steps = []
  broken = []
  // Olive pays and owns a workspace that Max is in. Solo pays and works alone.
  tables = {
    User: [
      { id: 'olive', stripeSubscriptionId: 'sub_olive', planTier: 'pro_annual' },
      { id: 'max', stripeSubscriptionId: null, planTier: 'free' },
      { id: 'solo', stripeSubscriptionId: 'sub_solo', planTier: 'pro_annual' },
    ],
    Team: [
      { id: 'team-olive', owner_id: 'olive' },
      { id: 'team-solo', owner_id: 'solo' },
    ],
    TeamMember: [
      { team_id: 'team-olive', user_id: 'olive', invited_by: 'olive' },
      { team_id: 'team-olive', user_id: 'max', invited_by: 'olive' },
      { team_id: 'team-solo', user_id: 'solo', invited_by: 'solo' },
    ],
    SimpleBanners: [
      { id: 'banner-olive', userId: 'olive' },
      { id: 'banner-max', userId: 'max' },
      { id: 'banner-solo-1', userId: 'solo' },
      { id: 'banner-solo-2', userId: 'solo' },
    ],
    Payment: [],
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

  it.each([
    ['works alone', 'solo'],
    ['is already gone', 'nobody'],
  ])('says it is deleted when the person %s, and when they press again', async (_, id) => {
    await expect(deleteAs(id)).resolves.toEqual({})
    await expect(deleteAs(id)).resolves.toEqual({})
    expect(cancel.mock.calls.length).toBeLessThan(2)
  })

  it('removes a banner made from another browser after the account was gone', async () => {
    tables.SimpleBanners.push({ id: 'banner-late', userId: 'nobody' })
    await expect(deleteAs('nobody')).resolves.toEqual({})
    expect(ids('SimpleBanners')).not.toContain('banner-late')
    expect(steps).toContain('clear banner-late')
  })
})

describe('other people', () => {
  beforeEach(() => withoutBanners('max'))

  it("leaves the owner's plan alone when a teammate deletes their account", async () => {
    await expect(deleteAs('max')).resolves.toEqual({})
    expect(getStripe).not.toHaveBeenCalled()
    expect(ids('User')).toEqual(['olive', 'solo'])
    expect(ids('SimpleBanners')).toContain('banner-olive')
  })

  it('cancels only their own plan when a teammate pays for one too', async () => {
    user('max').stripeSubscriptionId = 'sub_max'
    await expect(deleteAs('max')).resolves.toEqual({})
    expect(cancel.mock.calls).toEqual([['sub_max']])
  })

  it('stops an owner who still has other people in the workspace', async () => {
    const result = await deleteAs('olive')
    expect(result.status).toBe(409)
    expect(result.error).toContain('Team Settings')
    expect(getStripe).not.toHaveBeenCalled()
    expect(steps).toEqual([])
  })

  it('looks for other people in every workspace they own, not just the first', async () => {
    tables.Team.push({ id: 'team-solo-2', owner_id: 'solo' })
    tables.TeamMember.push({ team_id: 'team-solo-2', user_id: 'max' })
    expect((await deleteAs('solo')).status).toBe(409)
    expect(steps).toEqual([])
  })

  it.each([
    [['Shop'], '“Shop”.'],
    [['Shop', 'Blog', 'News'], '“Shop”, “Blog”, “News”.'],
    [['Shop', 'Blog', 'News', 'Jobs', 'Help'], '“Shop”, “Blog”, “News” and 2 more.'],
    [['', 'Blog'], '“Untitled Banner”, “Blog”.'],
  ])("stops a teammate whose banners would disappear from the owner's websites, and names them: %j", async (names, listed) => {
    tables.SimpleBanners.push(...names.map((name, i) => ({ id: `id-${i}`, name, userId: 'max' })))
    user('max').stripeSubscriptionId = 'sub_max'
    const result = await deleteAs('max')
    expect(result.status).toBe(409)
    expect(result.error).toContain(`workspace someone else owns: ${listed}`)
    expect(getStripe).not.toHaveBeenCalled()
    expect(steps).toEqual([])
  })

  // Only then is "where you only see your own banners" true.
  it('asks to empty their own workspace first when both stops apply', async () => {
    tables.Team.push({ id: 'team-max', owner_id: 'max' })
    tables.TeamMember.push(
      { team_id: 'team-max', user_id: 'max' },
      { team_id: 'team-max', user_id: 'solo' },
    )
    tables.SimpleBanners.push({ id: 'id-1', name: 'Shop', userId: 'max' })
    expect((await deleteAs('max')).error).toContain('Remove them in Team Settings first')
    expect(steps).toEqual([])
  })

  const SWITCH =
    'Check with the owner first. Then switch to your own workspace, where you only see your own banners, delete them there and try again.'
  const EMAIL = 'Check with the owner first, then email support@cookie-banner.ca.'
  // Leaving the shared workspace is never the way out: the banners would still disappear.
  it.each([
    { has: 'their own workspace', owns: true, isIn: true, says: SWITCH },
    { has: 'no workspace of their own', owns: false, isIn: false, says: EMAIL },
    { has: "their own workspace but isn't in it", owns: true, isIn: false, says: EMAIL },
  ])('tells a teammate who has $has the way out', async ({ owns, isIn, says }) => {
    tables.SimpleBanners.push({ id: 'id-1', name: 'Shop', userId: 'max' })
    if (owns) tables.Team.push({ id: 'team-max', owner_id: 'max' })
    if (isIn) tables.TeamMember.push({ team_id: 'team-max', user_id: 'max' })
    const { error } = await deleteAs('max')
    expect(error!.split('every website that uses them. ')[1]).toBe(says)
  })
})

describe('a database that refuses to update memberships', () => {
  it('stops before the plan when they invited someone to a workspace they do not own', async () => {
    withoutBanners('max')
    user('max').stripeSubscriptionId = 'sub_max'
    tables.TeamMember.push({ team_id: 'team-olive', user_id: 'ann', invited_by: 'max' })
    broken = ['update TeamMember']
    const result = await deleteAs('max')
    expect(result.status).toBe(500)
    expect(result.error).toContain('nothing was deleted')
    expect(steps).toEqual([])

    broken = []
    await expect(deleteAs('max')).resolves.toEqual({})
    expect(steps.slice(0, 2)).toEqual(['update TeamMember', 'cancel sub_max'])
    expect(tables.TeamMember.at(-1)).toMatchObject({ user_id: 'ann', invited_by: null })
  })

  it('does not get in the way of someone who invited nobody', async () => {
    broken = ['update TeamMember']
    await expect(deleteAs('solo')).resolves.toEqual({})
    expect(ids('User')).not.toContain('solo')
  })
})

describe('the plan', () => {
  it.each([
    ['the Stripe key is missing', () => getStripe.mockImplementation(() => { throw new Error('no key') })],
    ['Stripe does not answer', () => {
      cancel.mockRejectedValue(new Error('timeout'))
      retrieve.mockRejectedValue(new Error('timeout'))
    }],
    ['Stripe does not know the plan', () => {
      cancel.mockRejectedValue(new Error('No such subscription'))
      retrieve.mockRejectedValue(new Error('No such subscription'))
    }],
  ])('deletes nothing when %s', async (_, breakStripe) => {
    breakStripe()
    const result = await deleteAs('solo')
    expect(result.status).toBe(502)
    // Never "couldn't cancel": with no answer from Stripe, the plan may have ended after all.
    expect(result.error).toContain("couldn't confirm that your plan is cancelled, so nothing was deleted")
    expect(steps).toEqual([])
  })

  it.each(['active', 'trialing', 'past_due', 'unpaid', 'paused', 'incomplete'])(
    'deletes nothing when the cancel fails and the plan is still %s, because it could be charged',
    async (status) => {
      cancel.mockRejectedValue(new Error('refused'))
      retrieve.mockResolvedValue({ status })
      expect((await deleteAs('solo')).status).toBe(502)
      expect(steps).toEqual([])
    },
  )

  // Stripe refuses to cancel a plan twice. The same happens with two tabs, or when a cancel
  // worked but its answer got lost.
  it.each(['canceled', 'incomplete_expired'])(
    'carries on when the cancel fails because the plan is already %s',
    async (status) => {
      cancel.mockRejectedValue(new Error('No such subscription'))
      retrieve.mockResolvedValue({ status })
      await expect(deleteAs('solo')).resolves.toEqual({})
      expect(retrieve.mock.calls).toEqual([['sub_solo']])
      expect(ids('User')).not.toContain('solo')
    },
  )

  it('never calls Stripe more than twice, so slow answers still fit in the time limit', async () => {
    await deleteAs('solo')
    expect([cancel, retrieve].map((call) => call.mock.calls.length)).toEqual([1, 0])
    cancel.mockClear().mockRejectedValue(new Error('timeout'))
    await deleteAs('max')
    tables.User.push({ id: 'pia', stripeSubscriptionId: 'sub_pia' })
    await deleteAs('pia')
    expect([cancel, retrieve].map((call) => call.mock.calls.length)).toEqual([1, 1])
  })

  it('never calls Stripe for someone without a subscription', async () => {
    Object.assign(user('solo'), { stripeSubscriptionId: null, planTier: 'pro_lifetime' })
    await expect(deleteAs('solo')).resolves.toEqual({})
    expect(getStripe).not.toHaveBeenCalled()
    expect(ids('User')).not.toContain('solo')
  })

  it.each([{ planTier: 'pro_annual' }, { planTier: 'pro', billingCycle: 'annual' }])(
    'stops when a yearly plan was paid for but has no plan id: %o',
    async (plan) => {
      Object.assign(user('solo'), { stripeSubscriptionId: null, ...plan })
      tables.Payment = [{ id: 'pay-1', userId: 'solo', planTier: 'pro_annual' }]
      const result = await deleteAs('solo')
      expect(result.status).toBe(409)
      expect(result.error).toContain('support@cookie-banner.ca')
      expect(steps).toEqual([])
    },
  )

  it('deletes the account when a yearly plan without a plan id was set up by hand', async () => {
    user('solo').stripeSubscriptionId = null
    tables.Payment = [
      { id: 'pay-1', userId: 'solo', planTier: 'pro_lifetime' },
      { id: 'pay-2', userId: 'olive', planTier: 'pro_annual' },
    ]
    await expect(deleteAs('solo')).resolves.toEqual({})
    expect(ids('User')).not.toContain('solo')
  })
})

describe('when something fails', () => {
  // TeamMember is looked at twice: which workspaces is this person in, and who else is in theirs?
  it.each(['User', 'Team', 'TeamMember team_id', 'TeamMember user_id', 'SimpleBanners', 'Payment'])(
    'changes nothing when looking in %s fails',
    async (lookup) => {
      if (lookup === 'Payment') user('solo').stripeSubscriptionId = null
      broken = [`select ${lookup}`]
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

  const PLAN = 'Your plan is cancelled.'
  const BANNERS = 'Your banners are deleted.'
  const WORKSPACES = "You're no longer in any workspace."
  it.each([
    { fails: 'delete User', plan: true, banners: true, says: [PLAN, BANNERS, WORKSPACES] },
    { fails: 'delete TeamMember', plan: true, banners: true, says: [PLAN, BANNERS] },
    { fails: 'delete User', plan: false, banners: true, says: [BANNERS, WORKSPACES] },
    { fails: 'delete User', plan: false, banners: false, says: [WORKSPACES] },
    { fails: 'delete SimpleBanners', plan: true, banners: true, says: [PLAN] },
    { fails: 'delete SimpleBanners', plan: false, banners: true, says: [] },
  ])('says exactly what is already gone: $fails, plan $plan, banners $banners', async (when) => {
    if (!when.plan) Object.assign(user('solo'), { stripeSubscriptionId: null, planTier: 'free' })
    if (!when.banners) withoutBanners('solo')
    broken = [when.fails]
    const result = await deleteAs('solo')
    expect(result.status).toBe(500)
    expect(result.error).toContain("We couldn't finish deleting your account.")
    const said = [PLAN, BANNERS, WORKSPACES].filter((part) => result.error!.includes(part))
    expect(said).toEqual(when.says)
  })

  it("says nothing was deleted this time, because the try before it stopped halfway", async () => {
    broken = ['delete User']
    await deleteAs('solo')
    expect(ids('SimpleBanners')).not.toContain('banner-solo-1')

    cancel.mockRejectedValue(new Error('timeout'))
    retrieve.mockRejectedValue(new Error('timeout'))
    expect((await deleteAs('solo')).error).toContain('nothing was deleted this time')
    broken = ['select Team']
    expect((await deleteAs('solo')).error).toContain('nothing was deleted this time')
  })

  it("doesn't mention workspaces to someone who wasn't in one", async () => {
    tables.TeamMember = tables.TeamMember.filter((row) => row.user_id !== 'solo')
    broken = ['delete User']
    expect((await deleteAs('solo')).error).not.toContain('workspace')
  })
})
