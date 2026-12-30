import { describe, expect, it } from 'vitest'
import { addDays, findSpike, type Day } from './traffic-spike'

// Made-up site: about 100,000 views and 40,000 accepts/rejects a day.
const TODAY = '2030-03-20'
const NOON = new Date(`${TODAY}T12:00:00Z`)
const normal = (from: number, to: number, scale = 1): Day[] =>
  Array.from({ length: to - from + 1 }, (_, i) => {
    const wobble = [1, 1.1, 0.9, 1.2, 0.8, 1.05, 0.95][i % 7]
    return { date: addDays(TODAY, from + i), views: 100_000 * wobble * scale, choices: 40_000 * wobble * scale }
  })
const day = (offset: number, views: number, choices: number): Day => ({ date: addDays(TODAY, offset), views, choices })

describe('findSpike', () => {
  it('flags a four day flood with flat choices, and dates its start', () => {
    // Shape: 5x, then 10x, 10x, 4x the normal day, choices unchanged.
    const days = [...normal(-20, -4), day(-3, 500_000, 38_000), day(-2, 1_000_000, 36_000), day(-1, 1_000_000, 37_000), day(0, 200_000, 20_000)]
    expect(findSpike(days, NOON)).toMatchObject({ date: TODAY, isToday: true, since: addDays(TODAY, -3), views: 200_000 })
  })

  it('flags the flood on its first day, part way through', () => {
    expect(findSpike([...normal(-20, -1), day(0, 450_000, 19_000)], NOON)).toMatchObject({ isToday: true, since: TODAY })
  })

  it('catches a flood within hours, whatever time it starts', () => {
    // The job runs at :23. From `start` o'clock views arrive 8x as fast; accepts and rejects don't change.
    const hoursToFlag = (start: number) => {
      for (let hour = start; hour < start + 48; hour++) {
        const runs = (hour % 24) + 23 / 60
        const offset = Math.floor(hour / 24)
        const soFar = (from: number, to: number) => (100_000 / 24) * (Math.min(to, start) - Math.min(from, start) + 8 * (Math.max(to, start) - Math.max(from, start)))
        const days = normal(-20, -1)
        if (offset === 1) days.push(day(0, soFar(0, 24), 40_000))
        days.push(day(offset, soFar(offset * 24, offset * 24 + runs), (40_000 * runs) / 24))
        const now = new Date(Date.parse(`${addDays(TODAY, offset)}T00:00:00Z`) + runs * 3_600_000)
        if (findSpike(days, now)) return hour + 23 / 60 - start
      }
      return Infinity
    }
    for (let start = 0; start < 24; start++) expect(hoursToFlag(start), `starting at ${start}:00`).toBeLessThan(9)
    expect(hoursToFlag(0)).toBeLessThan(3)
  })

  it('flags yesterday when the flood only showed once the day had ended', () => {
    const days = [...normal(-20, -2), day(-1, 400_000, 40_000), day(0, 50_000, 20_000)]
    expect(findSpike(days, NOON)).toMatchObject({ date: addDays(TODAY, -1), isToday: false })
  })

  it('says nothing on a normal day', () => {
    expect(findSpike([...normal(-20, -1), day(0, 60_000, 24_000)], NOON)).toBeNull()
  })

  it('says nothing on a real busy day, where choices rise with views', () => {
    expect(findSpike([...normal(-20, -1), day(0, 250_000, 90_000)], NOON)).toBeNull()
  })

  it('is not put off by a handful of choices on a banner that hardly gets any', () => {
    const days = [...normal(-20, -1).map((d) => ({ ...d, choices: 10 })), day(0, 500_000, 60)]
    expect(findSpike(days, NOON)).not.toBeNull()
  })

  it('says nothing about a brand-new banner with no history', () => {
    expect(findSpike([day(0, 900_000, 100)], NOON)).toBeNull()
    expect(findSpike([...normal(-6, -1), day(0, 900_000, 100)], NOON)).toBeNull()
  })

  it('never flags a small site, however big the jump', () => {
    const days = [...normal(-20, -1, 0.005), day(0, 20_000, 100)]
    expect(findSpike(days, NOON)).toBeNull()
  })

  it('allows for busy hours early in the day', () => {
    // 01:00 UTC: compared with 6 hours of a normal day, not 1.
    expect(findSpike([...normal(-20, -1), day(0, 60_000, 0)], new Date(`${TODAY}T01:00:00Z`))).toBeNull()
  })
})
