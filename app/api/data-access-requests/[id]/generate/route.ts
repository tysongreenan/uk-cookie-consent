/**
 * Makes the report for a data request.
 *
 * POST (owner or admin, identity must be verified): { consentId?, reportNothingFound?, language? }
 *   With a consent ID it searches this workspace's records. Nothing found answers 404 with code "no_record" and
 *   leaves the request open, unless reportNothingFound asks for a report that says so.
 * maxDuration: 300s (configured in vercel.json)
 */

import { NextRequest, NextResponse } from 'next/server'
import { authorizeDSAR, getSupabaseAdmin, rowToDataAccessRequest } from '@/lib/dsar-helpers'
import { findConsentRecords, formatReportAsCSV, formatReportAsJSON, generateDSARReport, readConsentId, type GenerateReportOptions } from '@/lib/data-access-report'
import { renderDSARReportPDF } from '@/lib/dsar-pdf-template'
import { logActivity, AuditAction } from '@/lib/audit-log'
import type { DataAccessRequest } from '@/types'

// POST /api/data-access-requests/[id]/generate
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authorizeDSAR(request, 'admin')
    if (!auth.authorized) return auth.response

    const { id } = await params
    const supabase = getSupabaseAdmin()

    // Fetch the request
    const { data: row, error: fetchError } = await supabase
      .from('data_access_requests')
      .select('*')
      .eq('id', id)
      .eq('team_id', auth.teamId)
      .is('deleted_at', null)
      .single()

    if (fetchError || !row) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 })
    }

    // Precondition: must be identity_verified
    if (row.status !== 'identity_verified') {
      return NextResponse.json(
        { error: `Cannot generate report: status is "${row.status}", must be "identity_verified"` },
        { status: 409 }
      )
    }

    // Rate limit: max 10 processing requests per org per hour
    const { count } = await supabase
      .from('data_access_requests')
      .select('id', { count: 'exact', head: true })
      .eq('team_id', auth.teamId)
      .eq('status', 'processing')
      .gte('updated_at', new Date(Date.now() - 60 * 60 * 1000).toISOString())

    if ((count || 0) >= 10) {
      return NextResponse.json(
        { error: 'Rate limit exceeded: maximum 10 report generations per hour' },
        { status: 429 }
      )
    }

    // A finished report can't be made again, so don't guess what was asked.
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
    const language = body.language === 'fr' ? 'fr' : 'en'

    // Search before the request moves on, so a typing mistake or a failed search leaves it as it was.
    let search: GenerateReportOptions['search'] = null
    if (body.consentId) {
      const consentId = readConsentId(body.consentId)
      if (!consentId) {
        return NextResponse.json({ error: "That isn't a consent ID. It looks like 1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed." }, { status: 400 })
      }
      try {
        search = { consentId, records: await findConsentRecords(auth, consentId) }
      } catch (searchError) {
        console.error('[DSAR] Search failed:', searchError)
        return NextResponse.json({ error: "The search didn't work. Please try again." }, { status: 500 })
      }
      if (search.records.length === 0 && body.reportNothingFound !== true) {
        return NextResponse.json({ error: 'No record with this ID in this workspace.', code: 'no_record' }, { status: 404 })
      }
    }

    // Atomic compare-and-swap: only transition if still identity_verified (prevents race condition)
    const { data: casResult } = await supabase
      .from('data_access_requests')
      .update({ status: 'processing', updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('team_id', auth.teamId)
      .eq('status', 'identity_verified')
      .select('id')

    if (!casResult || casResult.length === 0) {
      return NextResponse.json(
        { error: 'Request is already being processed or status has changed' },
        { status: 409 }
      )
    }

    // Get org name
    const { data: team } = await supabase
      .from('Team')
      .select('name')
      .eq('id', auth.teamId)
      .single()

    const dsarRequest = rowToDataAccessRequest(row) as DataAccessRequest

    try {
      // Generate the report
      const report = generateDSARReport({
        request: dsarRequest,
        organizationName: team?.name || 'Unknown Organization',
        search,
        language,
      })

      // Format based on requested format
      let content: string | Buffer
      let contentType: string
      let fileExtension: string

      if (dsarRequest.reportFormat === 'pdf') {
        content = await renderDSARReportPDF(report)
        contentType = 'application/pdf'
        fileExtension = 'pdf'
      } else if (dsarRequest.reportFormat === 'csv') {
        content = formatReportAsCSV(report)
        contentType = 'text/csv'
        fileExtension = 'csv'
      } else {
        content = formatReportAsJSON(report)
        contentType = 'application/json'
        fileExtension = 'json'
      }

      // Upload to Supabase Storage
      const storagePath = `${auth.teamId}/${id}/report.${fileExtension}`
      const { error: uploadError } = await supabase.storage
        .from('dsar-reports')
        .upload(storagePath, content, {
          contentType,
          upsert: true,
        })

      if (uploadError) {
        console.error('[DSAR] Storage upload failed:', uploadError)
        throw new Error('Failed to store report')
      }

      // Determine final status
      const hasRefusedSections = (dsarRequest.refusedSections || []).length > 0
      const finalStatus = hasRefusedSections ? 'partially_refused' : 'completed'

      // Update request as completed
      const { error: finishError } = await supabase
        .from('data_access_requests')
        .update({
          status: finalStatus,
          report_storage_path: storagePath,
          completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('team_id', auth.teamId)
      // Otherwise it would stay on "processing" for good.
      if (finishError) throw new Error(finishError.message)

      logActivity(auth.userId, AuditAction.DATA_REQUEST_GENERATE, request, {
        requestId: id,
        subjectIdentifierType: dsarRequest.subjectIdentifierType,
        searched: Boolean(search),
        recordsFound: report.recordsFound,
      })

      return NextResponse.json({
        data: {
          status: finalStatus,
          result: report.result,
          recordsFound: report.recordsFound,
        },
      })
    } catch (genError) {
      // Mark as failed
      console.error('[DSAR] Generation failed:', genError)
      await supabase
        .from('data_access_requests')
        .update({
          status: 'failed',
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('team_id', auth.teamId)

      // Audit log the failure for compliance trail
      logActivity(auth.userId, AuditAction.DATA_REQUEST_GENERATE, request, {
        requestId: id,
        subjectIdentifierType: dsarRequest.subjectIdentifierType,
        failed: true,
        error: genError instanceof Error ? genError.message : 'Unknown error',
      })

      return NextResponse.json({ error: 'Report generation failed' }, { status: 500 })
    }
  } catch (error) {
    console.error('[DSAR] Generate error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
