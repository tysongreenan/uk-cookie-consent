/**
 * DSAR Report Generator — Law 25 / GDPR Data Subject Access Requests
 *
 * Consent choices are saved without a name, email address or IP address, and banner views only as daily
 * totals. So a search by any of those can't match a record, and the report says why instead. The consent ID
 * is the only thing that points at a saved choice.
 *
 * SECURITY: Only look people up through search_consent_records_for_dsar, which stays within the
 * requesting organization's records.
 */

import { createClient } from '@supabase/supabase-js'
import type {
  DSARReport,
  DSARReportSection,
  DataAccessRequest,
} from '@/types'

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase config missing: SUPABASE_SERVICE_ROLE_KEY is required for DSAR operations')
  return createClient(url, key)
}

// ── Bilingual labels ──────────────────────────────────────────────────

const LABELS: Record<string, Record<'en' | 'fr', string>> = {
  consent_records: { en: 'Consent Records', fr: 'Registres de consentement' },
  consent_records_desc: {
    en: 'Every interaction with cookie consent banners operated by this organization.',
    fr: 'Chaque interaction avec les bannières de consentement aux cookies exploitées par cette organisation.',
  },
  consent_records_empty: {
    en: "The banner statistics are daily totals of views and choices. They contain no name, email address or IP address, so they can't be linked to one person.",
    fr: 'Les statistiques des bannières sont des totaux quotidiens des affichages et des choix. Elles ne contiennent ni nom, ni adresse courriel, ni adresse IP; elles ne peuvent donc pas être reliées à une personne.',
  },
  analytics_events: { en: 'Analytics Events', fr: 'Événements analytiques' },
  analytics_events_desc: {
    en: 'Banner view, accept, reject, and preference events recorded.',
    fr: 'Événements d\'affichage, d\'acceptation, de rejet et de préférences des bannières enregistrés.',
  },
  analytics_events_empty: {
    en: "The banner statistics don't include individual events, only daily totals of views and choices.",
    fr: 'Les statistiques des bannières ne contiennent pas les événements individuels, seulement des totaux quotidiens des affichages et des choix.',
  },
  technical_data: { en: 'Technical Data Collected', fr: 'Données techniques collectées' },
  technical_data_desc: {
    en: 'IP addresses, user agents, device types, countries, and page paths recorded during consent interactions.',
    fr: 'Adresses IP, agents utilisateurs, types d\'appareils, pays et chemins de pages enregistrés lors des interactions de consentement.',
  },
  processing_purposes: { en: 'Data Processing Purposes', fr: 'Finalités du traitement des données' },
  processing_purposes_desc: {
    en: 'Why each category of data is collected, the legal basis, and retention periods.',
    fr: 'Pourquoi chaque catégorie de données est collectée, la base juridique et les périodes de conservation.',
  },
  retention_info: { en: 'Data Retention Information', fr: 'Informations sur la conservation des données' },
  retention_info_desc: {
    en: 'How long different categories of personal data are retained.',
    fr: 'Durée de conservation des différentes catégories de données personnelles.',
  },
  individual_consent_logs: { en: 'Individual Consent Logs', fr: 'Journaux de consentement individuels' },
  individual_consent_logs_desc: {
    en: 'Individual consent records showing each consent decision made by the data subject, including the consent reference ID, decision, cookie categories, and page visited.',
    fr: 'Enregistrements individuels de consentement montrant chaque décision prise par la personne concernée, incluant l\'identifiant de référence du consentement, la décision, les catégories de cookies et la page visitée.',
  },
  individual_consent_logs_empty: {
    en: "When a consent choice is saved, it gets a random consent ID. No name, email address or IP address is saved with it, so it can't be found from one.",
    fr: "Lorsqu'un choix de consentement est enregistré, il reçoit un identifiant aléatoire. Aucun nom, aucune adresse courriel ni aucune adresse IP n'est enregistré avec ce choix; il est donc impossible de le retrouver à partir de ces renseignements.",
  },
  individual_consent_logs_not_found: {
    en: 'No consent record with this consent ID was found for this organization.',
    fr: "Aucun enregistrement de consentement portant cet identifiant n'a été trouvé pour cette organisation.",
  },
  report_title: { en: 'Data Subject Access Report', fr: 'Rapport d\'accès aux données personnelles' },
}

function t(key: string, lang: 'en' | 'fr'): string {
  return LABELS[key]?.[lang] || LABELS[key]?.en || key
}

// ── Section generators ────────────────────────────────────────────────

/** A section about the person: refused, filled, or empty with the reason why. */
function subjectSection(
  key: 'consent_records' | 'individual_consent_logs' | 'analytics_events',
  request: DataAccessRequest,
  lang: 'en' | 'fr',
  rows: Record<string, unknown>[] = [],
  emptyReason = t(`${key}_empty`, lang)
): DSARReportSection {
  const section = { name: t(key, lang), description: t(`${key}_desc`, lang), data: [] }
  const refusal = request.refusedSections?.find((s) => s.section === key)
  if (refusal) return { ...section, refused: true, refusalReason: refusal.reason }
  if (rows.length === 0) return { ...section, refused: false, emptyReason }
  return { ...section, data: rows, refused: false }
}

async function findByConsentId(request: DataAccessRequest): Promise<Record<string, unknown>[]> {
  const { data, error } = await getSupabaseAdmin().rpc('search_consent_records_for_dsar', {
    p_user_id: request.organizationUserId,
    p_team_id: request.teamId,
    p_consent_id: request.subjectIdentifierValue,
  })
  // Without this, a failed search would tell the person that we hold nothing about them.
  if (error) throw new Error(`Consent record search failed: ${error.message}`)

  return ((data || []) as Record<string, unknown>[]).map((r) => ({
    consent_id: r.consent_id,
    recorded_at: r.recorded_at,
    decision: r.decision,
    categories: r.categories,
    country: r.country,
    page_path: r.page_path,
    banner_id: r.banner_id,
  }))
}

function generateProcessingPurposes(lang: 'en' | 'fr'): DSARReportSection {
  const purposes = [
    {
      category: lang === 'fr' ? 'Données de consentement' : 'Consent Data',
      purpose: lang === 'fr'
        ? 'Enregistrer les choix de consentement aux cookies des visiteurs conformément au RGPD, à la Loi 25 et au PECR.'
        : 'Record visitor cookie consent choices as required by GDPR, Law 25, and PECR.',
      legal_basis: lang === 'fr' ? 'Obligation légale' : 'Legal obligation',
      retention: lang === 'fr' ? '24 mois' : '24 months',
    },
    {
      category: lang === 'fr' ? 'Données techniques' : 'Technical Data',
      purpose: lang === 'fr'
        ? "L'adresse IP d'une requête sert à déterminer le pays et à limiter les abus. Les compteurs qui limitent les abus la conservent. Elle n'est pas enregistrée avec les choix de consentement ni avec les totaux."
        : "A request's IP address is used to work out the country and to limit abuse. The counters that limit abuse store it. It is not saved with consent records or totals.",
      legal_basis: lang === 'fr' ? 'Intérêt légitime' : 'Legitimate interest',
      // Cleared by app/api/cron/cleanup-rate-limits: once a day, every counter that started over 24 hours ago.
      retention: lang === 'fr' ? "Jusqu'à 2 jours" : 'Up to 2 days',
    },
    {
      category: lang === 'fr' ? 'Journaux de consentement individuels' : 'Individual Consent Logs',
      purpose: lang === 'fr'
        ? 'Enregistrer les décisions de consentement individuelles comme preuve de consentement conformément à la Loi 25 et au RGPD.'
        : 'Record individual consent decisions as proof of consent per Law 25 and GDPR.',
      legal_basis: lang === 'fr' ? 'Obligation légale' : 'Legal obligation',
      retention: lang === 'fr' ? '24 mois' : '24 months',
    },
    {
      category: lang === 'fr' ? 'Données analytiques' : 'Analytics Data',
      purpose: lang === 'fr'
        ? 'Statistiques agrégées sur les taux de consentement pour aider les organisations à optimiser la conformité.'
        : 'Aggregate statistics on consent rates to help organizations optimize compliance.',
      legal_basis: lang === 'fr' ? 'Intérêt légitime' : 'Legitimate interest',
      retention: lang === 'fr' ? '24 mois' : '24 months',
    },
  ]

  return {
    name: t('processing_purposes', lang),
    description: t('processing_purposes_desc', lang),
    data: purposes,
    refused: false,
  }
}

function generateRetentionInfo(lang: 'en' | 'fr'): DSARReportSection {
  const policies = [
    {
      data_category: lang === 'fr' ? 'Interactions des visiteurs avec les bannières' : 'Banner visitor interactions',
      retention_period: lang === 'fr' ? '24 mois' : '24 months',
    },
    {
      data_category: lang === 'fr' ? 'Journaux de consentement individuels' : 'Individual consent logs',
      retention_period: lang === 'fr' ? '24 mois' : '24 months',
    },
    {
      data_category: lang === 'fr' ? 'Journal d\'audit' : 'Audit log',
      retention_period: lang === 'fr' ? '13 mois' : '13 months',
    },
    {
      data_category: lang === 'fr' ? 'Demandes d\'accès aux données' : 'Data access requests',
      retention_period: lang === 'fr' ? '36 mois (preuve de conformité)' : '36 months (proof of compliance)',
    },
  ]

  return {
    name: t('retention_info', lang),
    description: t('retention_info_desc', lang),
    data: policies,
    refused: false,
  }
}

// ── Main generator ────────────────────────────────────────────────────

export interface GenerateReportOptions {
  request: DataAccessRequest
  organizationName: string
  language?: 'en' | 'fr'
}

export async function generateDSARReport(
  options: GenerateReportOptions
): Promise<DSARReport> {
  const startTime = Date.now()
  const { request, organizationName, language: lang = 'en' } = options

  // The form and the table only take a name, email or IP address so far.
  const byConsentId = (request.subjectIdentifierType as string) === 'consent_id'
  const records = byConsentId ? await findByConsentId(request) : []

  const subjectSections = [
    subjectSection('consent_records', request, lang),
    subjectSection(
      'individual_consent_logs', request, lang, records,
      t(byConsentId ? 'individual_consent_logs_not_found' : 'individual_consent_logs_empty', lang)
    ),
    subjectSection('analytics_events', request, lang),
  ]

  return {
    generatedAt: new Date().toISOString(),
    requestId: request.id,
    subjectIdentifier: {
      type: request.subjectIdentifierType,
      value: request.subjectIdentifierValue,
    },
    organization: {
      name: organizationName,
      teamId: request.teamId || '',
    },
    sections: [...subjectSections, generateProcessingPurposes(lang), generateRetentionInfo(lang)],
    language: lang,
    metadata: {
      dataSourcesQueried: byConsentId ? ['consent_records'] : [],
      recordsFound: subjectSections.reduce((sum, s) => sum + s.data.length, 0),
      generationDurationMs: Date.now() - startTime,
    },
  }
}

// ── CSV formatter ─────────────────────────────────────────────────────

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return ''
  let str = String(value)
  // Prevent CSV formula injection — prefix formula-start characters with a tab
  if (/^[=+\-@\t\r]/.test(str)) {
    str = '\t' + str
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\t')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function formatReportAsCSV(report: DSARReport): string {
  let csv = `# ${t('report_title', report.language)}\n`
  csv += `# Generated: ${report.generatedAt}\n`
  csv += `# Request ID: ${report.requestId}\n`
  csv += `# Subject: ${report.subjectIdentifier.type} = ${report.subjectIdentifier.value}\n\n`

  for (const section of report.sections) {
    csv += `# ${section.name}\n`
    if (section.refused) {
      csv += `# REFUSED: ${section.refusalReason || 'No reason provided'}\n\n`
      continue
    }
    if (section.data.length === 0) {
      csv += `# ${section.emptyReason || 'No data found'}\n\n`
      continue
    }

    const headers = Object.keys(section.data[0])
    csv += headers.join(',') + '\n'
    for (const row of section.data) {
      csv += headers.map((h) => csvEscape(row[h])).join(',') + '\n'
    }
    csv += '\n'
  }

  return csv
}

// ── JSON formatter ────────────────────────────────────────────────────

export function formatReportAsJSON(report: DSARReport): string {
  return JSON.stringify(report, null, 2)
}
