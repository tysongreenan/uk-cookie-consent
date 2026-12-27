import { inflateSync } from 'node:zlib'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DataAccessRequest, DSARReport } from '@/types'

// Stand-in for the live database. Only the consent ID search exists; every other call is recorded and fails.
const calls: { fn: string; args?: Record<string, unknown> }[] = []
let answer: { data: Record<string, unknown>[] | null; error: { message: string } | null }
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    rpc: async (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args })
      return answer
    },
    from: (table: string) => {
      calls.push({ fn: table })
      throw new Error(`the report should not read ${table}`)
    },
  }),
}))

const report = async (type: string, value: string, language: 'en' | 'fr' = 'en', refusedSections: DataAccessRequest['refusedSections'] = []) => {
  const { generateDSARReport } = await import('./data-access-report')
  return generateDSARReport({
    request: { id: 'r1', organizationUserId: 'u1', teamId: 't1', subjectIdentifierType: type, subjectIdentifierValue: value, refusedSections } as unknown as DataAccessRequest,
    organizationName: 'Olive Shop',
    language,
  })
}
const aboutThePerson = (r: DSARReport) => r.sections.slice(0, 3)

/** The words in a PDF: react-pdf writes them as hex strings inside compressed streams. Spaces and hyphens are dropped, because lines wrap. */
const squash = (s: string) => s.replace(/[\s\u00a0-]/g, '')
const pdfWords = (pdf: Buffer) =>
  squash(
    // By stated length: a stream's own last byte can look like the line ending after it.
    Array.from(pdf.toString('latin1').matchAll(/\/Length (\d+)[^>]*>>\s*stream\r?\n/g))
      .map((m) => {
        const start = m.index! + m[0].length
        try { return inflateSync(pdf.subarray(start, start + Number(m[1]))).toString('latin1') } catch { return '' }
      })
      .flatMap((s) => Array.from(s.matchAll(/<([0-9a-f]+)>/gi)).map((h) => Buffer.from(h[1], 'hex').toString('latin1')))
      .join('')
  )

describe('data access report', () => {
  beforeEach(() => {
    calls.length = 0
    answer = { data: [], error: null }
    Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: 'https://s', SUPABASE_SERVICE_ROLE_KEY: 'k' })
  })

  for (const [type, value] of [['name', 'Jean Tremblay'], ['email', 'jean@example.test'], ['ip', '203.0.113.50']]) {
    it(`by ${type}: is made for a team, finds nothing, and says why in both languages`, async () => {
      for (const language of ['en', 'fr'] as const) {
        const r = await report(type, value, language)
        expect(aboutThePerson(r).map((s) => s.data)).toEqual([[], [], []])
        for (const s of aboutThePerson(r)) {
          expect(s.emptyReason, s.name).toMatch(language === 'fr' ? /totaux|adresse courriel/ : /totals|email address/)
          // Consent logs save one row per choice, so only the statistics are "just totals".
          if (/totaux|totals/.test(s.emptyReason!)) expect(s.emptyReason, s.name).toMatch(language === 'fr' ? /^Les statistiques des bannières/ : /^The banner statistics/)
        }
        expect(r.metadata.recordsFound).toBe(0)
        expect(r.metadata.dataSourcesQueried).toEqual([])
      }
      expect(calls).toEqual([])
    })
  }

  it('prints the reasons in every format, in French too', async () => {
    const { formatReportAsCSV, formatReportAsJSON } = await import('./data-access-report')
    const { renderDSARReportPDF } = await import('./dsar-pdf-template')
    for (const language of ['en', 'fr'] as const) {
      const r = await report('name', 'Jean Tremblay', language)
      const csv = formatReportAsCSV(r), json = formatReportAsJSON(r), pdf = pdfWords(await renderDSARReportPDF(r))
      for (const s of aboutThePerson(r)) {
        expect(csv).toContain(`# ${s.emptyReason}\n`)
        expect(json).toContain(s.emptyReason)
        expect(pdf).toContain(squash(s.emptyReason!))
      }
      expect(csv + json).not.toContain('No data found')
      expect(pdf).not.toContain('Nodatafound')
    }
  }, 20_000)

  // The abuse counters keep IP addresses, and nothing clears them yet. Consent records never had them.
  it('says what really happens to IP addresses', async () => {
    for (const language of ['en', 'fr'] as const) {
      const row = (await report('ip', '203.0.113.50', language)).sections[3].data[1]
      expect(row.purpose).toMatch(language === 'fr' ? /compteurs .* la conservent.*pas enregistrée avec les choix/ : /counters .* store it.*not saved with consent records/)
      expect(row.purpose).not.toMatch(/user agent|agents utilisateurs/)
      expect(row.retention).toBe(language === 'fr' ? 'Aucune durée fixe' : 'No set period')
    }
  })

  // The form and the table don't offer a consent ID yet, but the library can already search by one.
  it('by consent ID: searches this organization only and counts only the person’s records', async () => {
    answer = { data: [{ consent_id: 'c1', recorded_at: '2026-12-01T10:00:00+00:00', decision: 'accept', categories: {}, country: 'CA', page_path: '/shop', banner_id: 'b1', hashed_cookie_id: 'h' }], error: null }
    const r = await report('consent_id', 'c1')
    expect(calls).toEqual([{ fn: 'search_consent_records_for_dsar', args: { p_user_id: 'u1', p_team_id: 't1', p_consent_id: 'c1' } }])
    expect(r.sections[1].data).toHaveLength(1)
    expect(r.sections[1].emptyReason).toBeUndefined()
    expect(r.metadata).toMatchObject({ recordsFound: 1, dataSourcesQueried: ['consent_records'] })
  })

  it('by consent ID: fails instead of saying "nothing found" when the search fails', async () => {
    answer = { data: null, error: { message: 'timeout' } }
    await expect(report('consent_id', 'c1')).rejects.toThrow(/timeout/)
  })

  it('shows a refused section as refused, with the reason given', async () => {
    const r = await report('name', 'Jean Tremblay', 'en', [{ section: 'analytics_events', reason: 'Trade secret' }])
    expect(r.sections[2]).toMatchObject({ refused: true, refusalReason: 'Trade secret', data: [] })
    expect(r.sections[2].emptyReason).toBeUndefined()
    expect(r.sections[0].refused).toBe(false)
  })
})
