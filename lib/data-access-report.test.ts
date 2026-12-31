import { inflateSync } from 'node:zlib'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DataAccessRequest } from '@/types'

const calls: { fn: string; args: Record<string, unknown> }[] = []
let answer: { data: ConsentRecord[] | null; error: { message: string } | null }
vi.mock('@/lib/dsar-helpers', () => ({
  getSupabaseAdmin: () => ({ rpc: async (fn: string, args: Record<string, unknown>) => (calls.push({ fn, args }), answer) }),
}))

import { findConsentRecords, formatReportAsCSV, formatReportAsJSON, generateDSARReport, readConsentId, type ConsentRecord } from './data-access-report'
import { renderDSARReportPDF } from './dsar-pdf-template'

const ID = '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed'
const record: ConsentRecord = {
  consent_id: ID, hashed_cookie_id: 'abc123', recorded_at: '2026-12-01T10:00:00+00:00', decision: 'custom',
  categories: { analytics: true, marketing: false, functionality: true }, country: 'CA', page_path: '/shop', banner_id: 'banner-1',
}
const report = (records: ConsentRecord[] | null, language: 'en' | 'fr' = 'en', refusedSections: DataAccessRequest['refusedSections'] = [], value = 'Jean Tremblay') =>
  generateDSARReport({
    request: { id: 'r1', teamId: 't1', subjectIdentifierType: 'name', subjectIdentifierValue: value, refusedSections } as unknown as DataAccessRequest,
    organizationName: 'Olive Shop',
    search: records && { consentId: ID, records },
    language,
  })

/** The words in a PDF: react-pdf writes them as hex strings inside compressed streams. Spaces and hyphens are dropped, because lines wrap. */
const squash = (s: string) => s.replace(/[\s\u00a0-]/g, '')
// The PDF's own font uses Windows' codes for these.
const plainQuotes = (s: string) => s.replace(/[’\x92]/g, "'").replace(/[“”\x93\x94]/g, '"')
const pdfWords = (pdf: Buffer) =>
  plainQuotes(squash(
    // By stated length: a stream's own last byte can look like the line ending after it.
    Array.from(pdf.toString('latin1').matchAll(/\/Length (\d+)[^>]*>>\s*stream\r?\n/g))
      .map((m) => {
        const start = m.index! + m[0].length
        try { return inflateSync(pdf.subarray(start, start + Number(m[1]))).toString('latin1') } catch { return '' }
      })
      .flatMap((s) => Array.from(s.matchAll(/<([0-9a-f]+)>/gi)).map((h) => Buffer.from(h[1], 'hex').toString('latin1')))
      .join('')
  ))

beforeEach(() => {
  calls.length = 0
  answer = { data: [record], error: null }
})

describe('the search', () => {
  it('looks in one workspace: its own records and its owner’s', async () => {
    expect(await findConsentRecords({ teamId: 't1', ownerId: 'boss' }, ID)).toEqual([record])
    expect(calls).toEqual([{ fn: 'search_consent_records_for_dsar', args: { p_user_id: 'boss', p_team_id: 't1', p_consent_id: ID } }])
  })

  it('fails instead of finding nothing when the database doesn’t answer', async () => {
    answer = { data: null, error: { message: 'timeout' } }
    await expect(findConsentRecords({ teamId: 't1', ownerId: 'boss' }, ID)).rejects.toThrow(/timeout/)
  })

  it('reads the ID out of what was pasted', () => {
    expect(readConsentId(`  ${ID.toUpperCase()} `)).toBe(ID)
    expect(readConsentId(`[CookieBanner] Your consent reference: ${ID}`)).toBe(ID)
    for (const not of ['jean@example.test', '203.0.113.50', ID.slice(1), '', 7, null]) expect(readConsentId(not)).toBeNull()
  })
})

describe('the report', () => {
  it('says which of the three it is: found, not found, not searched', () => {
    expect(report([record])).toMatchObject({ result: '1 saved choice found', consentId: ID, recordsFound: 1 })
    expect(report([])).toMatchObject({ result: 'No record with this ID', consentId: ID, recordsFound: 0 })
    expect(report([]).sections[0].emptyReason).toMatch(/^No record with this ID/)
    expect(report(null)).toMatchObject({ result: expect.stringMatching(/^No search was done/), consentId: null, recordsFound: 0 })
    expect(report(null).sections[0].emptyReason).toMatch(/without a name, email address or IP address/)
  })

  it('shows a saved choice in plain words, with everything the record holds', () => {
    expect(report([record]).sections[0].data).toEqual([{
      'Consent ID': ID, Time: '2026-12-01 10:00:00 UTC', Choice: 'Own selection', Allowed: 'Analytics, Functionality', 'Not allowed': 'Marketing',
      Country: 'CA', Page: '/shop', Banner: 'banner-1', Fingerprint: 'abc123',
    }])
  })

  it('has the same words in every format, in both languages', async () => {
    for (const language of ['en', 'fr'] as const) {
      for (const records of [[record], [], null]) {
        const r = report(records, language)
        const csv = formatReportAsCSV(r), json = formatReportAsJSON(r), pdf = pdfWords(await renderDSARReportPDF(r))
        const words = [r.result, r.scope, ...r.sections.flatMap((s) => [s.name, ...(s.emptyReason ? [s.emptyReason] : []), ...s.data.flatMap((row) => Object.values(row) as string[])])]
        for (const w of words) {
          expect(csv.replace(/""/g, '"')).toContain(w)
          expect(json).toContain(w)
          expect(pdf).toContain(plainQuotes(squash(w)))
        }
        expect(csv + json + pdf).not.toMatch(/\[object|undefined/)
      }
    }
  }, 20_000)

  // Nothing deletes these records, and the report can't speak for the site owner's law.
  it('promises nothing we don’t do', () => {
    for (const language of ['en', 'fr'] as const) {
      const text = JSON.stringify([report([record], language), report(null, language)])
      expect(text).not.toMatch(/\d+ (months|mois|days|jours)|Law 25|Loi 25|GDPR|RGPD|compl(y|ian)|conform/i)
      expect(text).toMatch(language === 'fr' ? /pas supprimés automatiquement/ : /not deleted automatically/)
    }
  })

  it('shows a refused section as refused, with the reason given', () => {
    const r = report([record], 'en', [{ section: 'consent_records', reason: 'Trade secret' }])
    expect(r.sections[0]).toMatchObject({ refused: true, refusalReason: 'Trade secret', data: [] })
    expect(formatReportAsCSV(r)).toContain('# Not included. Reason: Trade secret')
    expect(r.sections[1].refused).toBe(false)
  })

  it('keeps typed text from starting a line or cell of its own in the CSV', () => {
    expect(formatReportAsCSV(report(null, 'en', [], 'Jean\n=1+1'))).toContain('\n# Asked by: Jean =1+1\n')
    expect(formatReportAsCSV(report(null, 'en', [], 'Jean,=1+1 "x"'))).toContain('\n"# Asked by: Jean,=1+1 ""x"""\n')
  })
})
