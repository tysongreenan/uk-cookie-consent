/** The data access report as a PDF. The words come from lib/data-access-report.ts. */

import React from 'react'
import { Document, Page, Text, View, StyleSheet, renderToBuffer } from '@react-pdf/renderer'
import { REPORT_WORDS } from '@/lib/data-access-report'
import type { DSARReport, DSARReportSection } from '@/types'

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 10,
    fontFamily: 'Helvetica',
    color: '#1a1a1a',
  },
  header: {
    marginBottom: 24,
    borderBottomWidth: 2,
    borderBottomColor: '#0E768C',
    paddingBottom: 16,
  },
  title: {
    fontSize: 20,
    fontFamily: 'Helvetica-Bold',
    color: '#0E768C',
    marginBottom: 6,
  },
  result: {
    fontSize: 12,
    fontFamily: 'Helvetica-Bold',
    color: '#1a1a1a',
  },
  metaRow: {
    flexDirection: 'row',
    marginBottom: 3,
  },
  metaLabel: {
    width: 140,
    fontFamily: 'Helvetica-Bold',
    fontSize: 9,
    color: '#555',
  },
  metaValue: {
    fontSize: 9,
    color: '#333',
    flex: 1,
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: 'Helvetica-Bold',
    color: '#0E768C',
    marginTop: 20,
    marginBottom: 6,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  sectionDescription: {
    fontSize: 9,
    color: '#555',
    marginBottom: 10,
  },
  refusedBadge: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 4,
    padding: 8,
    marginBottom: 10,
  },
  refusedText: {
    fontSize: 9,
    color: '#dc2626',
    fontFamily: 'Helvetica-Bold',
  },
  record: {
    marginBottom: 10,
    paddingTop: 6,
    borderTopWidth: 0.5,
    borderTopColor: '#e5e7eb',
  },
  table: {
    marginBottom: 12,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#f3f4f6',
    borderBottomWidth: 1,
    borderBottomColor: '#d1d5db',
    paddingVertical: 5,
    paddingHorizontal: 4,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: '#e5e7eb',
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  tableHeaderCell: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: '#374151',
    flex: 1,
    paddingRight: 4,
  },
  tableCell: {
    fontSize: 8,
    color: '#4b5563',
    flex: 1,
    paddingRight: 4,
  },
  emptySection: {
    fontSize: 9,
    color: '#333',
    marginBottom: 10,
  },
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 40,
    right: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 0.5,
    borderTopColor: '#d1d5db',
    paddingTop: 8,
  },
  footerText: {
    fontSize: 8,
    color: '#6b7280',
  },
  pageNumber: {
    fontSize: 8,
    color: '#6b7280',
  },
  scope: {
    marginTop: 10,
    fontSize: 9,
    color: '#333',
    lineHeight: 1.4,
  },
})

/** A visitor has one or two saved choices. This only keeps an odd case from making a huge file. */
const MAX_ROWS = 100
/** More columns than this don't fit side by side on a page, so each row becomes a list. */
const MAX_COLUMNS = 4

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metaRow}>
      <Text style={styles.metaLabel}>{label}:</Text>
      <Text style={styles.metaValue}>{value}</Text>
    </View>
  )
}

function Rows({ rows }: { rows: Record<string, unknown>[] }) {
  const headers = Object.keys(rows[0])
  if (headers.length > MAX_COLUMNS) {
    return (
      <>
        {rows.map((row, i) => (
          <View key={i} style={styles.record} wrap={false}>
            {headers.map((h) => <Fact key={h} label={h} value={String(row[h] ?? '')} />)}
          </View>
        ))}
      </>
    )
  }
  return (
    <View style={styles.table}>
      <View style={styles.tableHeader}>
        {headers.map((h) => <Text key={h} style={styles.tableHeaderCell}>{h}</Text>)}
      </View>
      {rows.map((row, i) => (
        <View key={i} style={styles.tableRow} wrap={false}>
          {headers.map((h) => <Text key={h} style={styles.tableCell}>{String(row[h] ?? '')}</Text>)}
        </View>
      ))}
    </View>
  )
}

function ReportSection({ section, refusedLabel }: { section: DSARReportSection; refusedLabel: string }) {
  return (
    <View>
      <Text style={styles.sectionTitle} minPresenceAhead={60}>{section.name}</Text>
      <Text style={styles.sectionDescription}>{section.description}</Text>
      {section.refused ? (
        <View style={styles.refusedBadge}>
          <Text style={styles.refusedText}>{refusedLabel}: {section.refusalReason || '-'}</Text>
        </View>
      ) : section.data.length === 0 ? (
        <Text style={styles.emptySection}>{section.emptyReason}</Text>
      ) : (
        <Rows rows={section.data.slice(0, MAX_ROWS)} />
      )}
      {section.data.length > MAX_ROWS && <Text style={styles.emptySection}>{MAX_ROWS} / {section.data.length}</Text>}
    </View>
  )
}

function DSARPDFDocument({ report }: { report: DSARReport }) {
  const words = REPORT_WORDS[report.language]
  return (
    <Document title={words.title} language={report.language}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>{words.title}</Text>
          <Text style={styles.result}>{words.result}: {report.result}</Text>
        </View>

        <View style={{ marginBottom: 4 }}>
          <Fact label={words.consentId} value={report.consentId ?? words.notGiven} />
          <Fact label={words.askedBy} value={report.subjectIdentifier.value} />
          <Fact label={words.organization} value={report.organization.name} />
          <Fact label={words.requestId} value={report.requestId} />
          <Fact label={words.made} value={report.generatedAt.slice(0, 10)} />
          <Text style={styles.scope}>{report.scope}</Text>
        </View>

        {report.sections.map((section) => (
          <ReportSection key={section.name} section={section} refusedLabel={words.refused} />
        ))}

        <View style={styles.footer} fixed>
          <Text style={styles.footerText}>{words.madeWith}</Text>
          <Text style={styles.pageNumber} render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}

/**
 * Render a DSAR report as a PDF buffer.
 * The buffer can be uploaded directly to Supabase Storage.
 */
export async function renderDSARReportPDF(report: DSARReport): Promise<Buffer> {
  return await renderToBuffer(<DSARPDFDocument report={report} />)
}
