/**
 * The report a site owner gives to a visitor who asks what their cookie banner holds about them.
 *
 * Choices are saved without a name, email address or IP address, and banner views only as daily totals. The
 * random consent ID is the only thing that points at one saved choice. Everything below is read by the visitor:
 * keep it true. If what we save, or for how long, changes, change the words here too.
 */

import { getSupabaseAdmin } from '@/lib/dsar-helpers'
import type { DSARReport, DSARReportSection, DataAccessRequest } from '@/types'

type Lang = 'en' | 'fr'
type Row = Record<string, string>

export const REPORT_WORDS = {
  en: {
    title: 'Data access report',
    result: 'Result',
    requestId: 'Request ID',
    made: 'Made on',
    askedBy: 'Asked by',
    organization: 'Organization',
    consentId: 'Consent ID',
    notGiven: 'Not given',
    refused: 'Not included. Reason',
    page: 'Page',
    scope: 'This report only covers the cookie banner on this organization’s websites. The organization may hold other information about you, such as orders or emails. Ask them about that.',
    madeWith: 'Made with cookie-banner.ca',
    found: (n: number) => (n === 1 ? '1 saved choice found' : `${n} saved choices found`),
    notFound: 'No record with this ID',
    notSearched: 'No search was done, because no consent ID was given',
    choices: 'Saved cookie choices',
    choicesAbout: 'When a choice in the cookie banner is saved, it gets a random consent ID.',
    choicesNotSearched: 'No consent ID was given. Choices are saved without a name, email address or IP address, so the ID is the only way to find one.',
    choicesNotFound: 'No record with this ID. We looked in the choices saved for this organization.',
    totals: 'Banner statistics',
    totalsAbout: 'How often the banner was shown and what people chose.',
    totalsEmpty: 'These are daily totals, counted by things like page, country and type of device. They contain no name, email address, IP address or consent ID, so they can’t be linked to one person.',
    kept: 'What the cookie banner keeps',
    keptAbout: 'What is kept, why, and for how long.',
  },
  fr: {
    title: 'Rapport d’accès aux données',
    result: 'Résultat',
    requestId: 'Numéro de demande',
    made: 'Produit le',
    askedBy: 'Demandé par',
    organization: 'Organisation',
    consentId: 'Identifiant de consentement',
    notGiven: 'Non fourni',
    refused: 'Non inclus. Raison',
    page: 'Page',
    scope: 'Ce rapport porte uniquement sur la bannière de cookies des sites Web de cette organisation. L’organisation peut détenir d’autres renseignements à votre sujet, comme des commandes ou des courriels. Posez-lui la question.',
    madeWith: 'Produit avec cookie-banner.ca',
    found: (n: number) => (n === 1 ? '1 choix enregistré trouvé' : `${n} choix enregistrés trouvés`),
    notFound: 'Aucun enregistrement avec cet identifiant',
    notSearched: 'Aucune recherche effectuée, car aucun identifiant de consentement n’a été fourni',
    choices: 'Choix enregistrés',
    choicesAbout: 'Lorsqu’un choix fait dans la bannière de cookies est enregistré, il reçoit un identifiant de consentement aléatoire.',
    choicesNotSearched: 'Aucun identifiant de consentement n’a été fourni. Les choix sont enregistrés sans nom, adresse courriel ni adresse IP; l’identifiant est donc le seul moyen d’en retrouver un.',
    choicesNotFound: 'Aucun enregistrement avec cet identifiant. Nous avons cherché dans les choix enregistrés pour cette organisation.',
    totals: 'Statistiques des bannières',
    totalsAbout: 'Le nombre d’affichages de la bannière et les choix faits.',
    totalsEmpty: 'Ce sont des totaux quotidiens, comptés par exemple par page, pays et type d’appareil. Ils ne contiennent ni nom, ni adresse courriel, ni adresse IP, ni identifiant de consentement; ils ne peuvent donc pas être reliés à une personne.',
    kept: 'Ce que la bannière de cookies conserve',
    keptAbout: 'Ce qui est conservé, pourquoi et pendant combien de temps.',
  },
} as const

const CHOICES = {
  en: { accept: 'Accepted', reject: 'Rejected', custom: 'Own selection' },
  fr: { accept: 'Accepté', reject: 'Refusé', custom: 'Sélection personnalisée' },
} as const

const CATEGORIES = {
  en: { analytics: 'Analytics', marketing: 'Marketing', functionality: 'Functionality' },
  fr: { analytics: 'Statistiques', marketing: 'Marketing', functionality: 'Fonctionnalité' },
} as const

// ── Finding a saved choice ────────────────────────────────────────────

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i

/** The ID in what someone pasted, also when it's the whole line from the browser's console. */
export function readConsentId(pasted: unknown): string | null {
  return typeof pasted === 'string' ? pasted.slice(0, 500).match(UUID)?.[0].toLowerCase() ?? null : null
}

export interface ConsentRecord {
  consent_id: string
  hashed_cookie_id: string
  recorded_at: string
  decision: string
  categories: Record<string, boolean> | null
  country: string | null
  page_path: string | null
  banner_id: string
}

/**
 * The records with this ID that belong to one workspace: saved for it, or for a banner of its owner.
 * Pass the workspace's owner, not the person asking: a member's banners elsewhere are not this workspace's.
 * Uses the index on consent_id. Throws when the search fails, so that never reads as "nothing found".
 */
export async function findConsentRecords(workspace: { teamId: string; ownerId: string }, consentId: string): Promise<ConsentRecord[]> {
  const { data, error } = await getSupabaseAdmin().rpc('search_consent_records_for_dsar', {
    p_user_id: workspace.ownerId,
    p_team_id: workspace.teamId,
    p_consent_id: consentId,
  })
  if (error) throw new Error(`Consent record search failed: ${error.message}`)
  return (data || []) as ConsentRecord[]
}

// ── Sections ──────────────────────────────────────────────────────────

function choiceRow(record: ConsentRecord, lang: Lang): Row {
  const named = (allowed: boolean) =>
    Object.entries(record.categories || {})
      .filter(([, on]) => Boolean(on) === allowed)
      .map(([key]) => CATEGORIES[lang][key as keyof (typeof CATEGORIES)[Lang]] ?? key)
      .join(', ') || '-'
  const time = `${new Date(record.recorded_at).toISOString().slice(0, 19).replace('T', ' ')} UTC`
  const choice: string = CHOICES[lang][record.decision as keyof (typeof CHOICES)[Lang]] ?? record.decision
  const country = record.country && record.country !== 'unknown' ? record.country : '-'
  return lang === 'fr'
    ? { 'Identifiant de consentement': record.consent_id, Date: time, Choix: choice, Autorisé: named(true), 'Non autorisé': named(false), Pays: country, Page: record.page_path || '-', Bannière: record.banner_id, Empreinte: record.hashed_cookie_id }
    : { 'Consent ID': record.consent_id, Time: time, Choice: choice, Allowed: named(true), 'Not allowed': named(false), Country: country, Page: record.page_path || '-', Banner: record.banner_id, Fingerprint: record.hashed_cookie_id }
}

function keptRows(lang: Lang): Row[] {
  const rows: [string, string, string][] = lang === 'fr'
    ? [
        ['Choix enregistrés', 'Pour montrer ce qui a été choisi et quand. Un enregistrement contient l’identifiant, l’heure, le choix, le pays, la page, la bannière et une empreinte calculée à partir de l’identifiant ou d’un cookie précédent.', 'Aucune date de fin. Ils ne sont pas supprimés automatiquement.'],
        ['Totaux quotidiens', 'Pour voir combien de fois la bannière est affichée et ce que les gens choisissent.', 'Aucune date de fin. Ils ne sont pas supprimés automatiquement.'],
        ['Adresse IP', 'Sert à déterminer le pays et à limiter les abus. Elle n’est enregistrée ni avec les choix ni avec les totaux.', 'Brièvement, en mémoire. L’hébergeur peut la garder plus longtemps dans ses propres journaux.'],
        ['Cookies dans votre navigateur : « cookie_consent » et, sur certains sites, « euconsent-v2 »', 'Se souviennent de vos choix sur le site. Ils ne contiennent pas l’identifiant de consentement.', 'Jusqu’à leur expiration ou jusqu’à ce que vous les supprimiez.'],
        ['Cette demande', 'Le nom et l’adresse courriel que vous avez fournis, la façon dont votre identité a été vérifiée et ce rapport, pour vous répondre.', 'Aucune date de fin. Elle n’est pas supprimée automatiquement.'],
      ]
    : [
        ['Saved choices', 'To show what was chosen and when. A record holds the ID, the time, the choice, the country, the page, the banner and a fingerprint worked out from the ID or from an earlier cookie.', 'No end date. They are not deleted automatically.'],
        ['Daily totals', 'To see how often the banner is shown and what people choose.', 'No end date. They are not deleted automatically.'],
        ['IP address', 'Used to work out the country and to limit abuse. It is not saved with choices or totals.', 'Briefly, in memory. The hosting company may keep it longer in its own logs.'],
        ['Cookies in your browser: “cookie_consent” and, on some sites, “euconsent-v2”', 'Remember your choices on the site. They do not contain the consent ID.', 'Until they expire or you delete them.'],
        ['This request', 'The name and email address you gave, how your identity was checked, and this report, to answer you.', 'No end date. It is not deleted automatically.'],
      ]
  const [what, why, howLong] = lang === 'fr' ? ['Quoi', 'Pourquoi', 'Combien de temps'] : ['What', 'Why', 'How long']
  return rows.map(([a, b, c]) => ({ [what]: a, [why]: b, [howLong]: c }))
}

// ── The report ────────────────────────────────────────────────────────

export interface GenerateReportOptions {
  request: DataAccessRequest
  organizationName: string
  /** What was searched and what came back. Null when the visitor had no consent ID. */
  search: { consentId: string; records: ConsentRecord[] } | null
  language?: Lang
}

export function generateDSARReport({ request, organizationName, search, language: lang = 'en' }: GenerateReportOptions): DSARReport {
  const words = REPORT_WORDS[lang]
  const records = search?.records ?? []
  const section = (key: string, name: string, description: string, data: Row[], emptyReason?: string): DSARReportSection => {
    const refusal = request.refusedSections?.find((s) => s.section === key)
    if (refusal) return { name, description, data: [], refused: true, refusalReason: refusal.reason }
    return { name, description, data, refused: false, ...(data.length ? {} : { emptyReason }) }
  }

  return {
    generatedAt: new Date().toISOString(),
    requestId: request.id,
    result: !search ? words.notSearched : records.length ? words.found(records.length) : words.notFound,
    consentId: search?.consentId ?? null,
    subjectIdentifier: { type: request.subjectIdentifierType, value: request.subjectIdentifierValue },
    organization: { name: organizationName, teamId: request.teamId || '' },
    sections: [
      section('consent_records', words.choices, words.choicesAbout, records.map((r) => choiceRow(r, lang)), search ? words.choicesNotFound : words.choicesNotSearched),
      section('analytics_events', words.totals, words.totalsAbout, [], words.totalsEmpty),
      section('retention_info', words.kept, words.keptAbout, keptRows(lang)),
    ],
    scope: words.scope,
    language: lang,
    recordsFound: records.length,
  }
}

// ── CSV and JSON ──────────────────────────────────────────────────────

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return ''
  let str = String(value)
  // Prevent CSV formula injection — prefix formula-start characters with a tab
  if (/^[=+\-@\t\r]/.test(str)) {
    str = '\t' + str
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r') || str.includes('\t')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/** A line of text above the tables. It can hold what people typed, so it stays one line and one cell. */
const note = (text: string) => csvEscape(`# ${text.replace(/\s+/g, ' ')}`)

export function formatReportAsCSV(report: DSARReport): string {
  const words = REPORT_WORDS[report.language]
  const lines = [
    note(words.title),
    note(`${words.result}: ${report.result}`),
    note(`${words.consentId}: ${report.consentId ?? words.notGiven}`),
    note(`${words.askedBy}: ${report.subjectIdentifier.value}`),
    note(`${words.organization}: ${report.organization.name}`),
    note(`${words.requestId}: ${report.requestId}`),
    note(`${words.made}: ${report.generatedAt}`),
    note(report.scope),
    '',
  ]
  for (const section of report.sections) {
    lines.push(note(section.name))
    if (section.refused) lines.push(note(`${words.refused}: ${section.refusalReason || '-'}`))
    else if (section.data.length === 0) lines.push(note(section.emptyReason || '-'))
    else {
      const headers = Object.keys(section.data[0])
      lines.push(headers.map(csvEscape).join(','), ...section.data.map((row) => headers.map((h) => csvEscape(row[h])).join(',')))
    }
    lines.push('')
  }
  return lines.join('\n')
}

export function formatReportAsJSON(report: DSARReport): string {
  return JSON.stringify(report, null, 2)
}
