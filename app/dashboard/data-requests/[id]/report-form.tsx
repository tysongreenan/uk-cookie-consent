'use client'

import { useState } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface ReportFormProps {
  requestId: string
  /** The last try broke off, so the request has to be put back first. */
  failed: boolean
  /** The report is made. `result` is its first line. */
  onDone: (result: string) => void
}

const headers = { 'Content-Type': 'application/json', 'x-requested-with': 'dashboard' }

export function ReportForm({ requestId, failed, onDone }: ReportFormProps) {
  const [consentId, setConsentId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [nothingFound, setNothingFound] = useState(false)

  const makeReport = async (reportNothingFound: boolean) => {
    setBusy(true)
    setError('')
    setNothingFound(false)
    try {
      if (failed) {
        const reset = await fetch(`/api/data-access-requests/${requestId}`, { method: 'PATCH', headers, body: JSON.stringify({ status: 'identity_verified' }) })
        if (!reset.ok) throw new Error((await reset.json()).error)
      }
      const res = await fetch(`/api/data-access-requests/${requestId}/generate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ consentId: consentId.trim() || undefined, reportNothingFound, language: 'en' }),
      })
      const json = await res.json()
      if (res.ok) return onDone(json.data.result)
      setNothingFound(json.code === 'no_record')
      setError(json.error || 'The report could not be made. Please try again.')
    } catch (e) {
      setError((e instanceof Error && !(e instanceof TypeError || e instanceof SyntaxError) && e.message) || 'Could not reach the server. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="text-base">Report</CardTitle>
      </CardHeader>
      <CardContent>
        {failed && <p className="mb-4 text-sm text-destructive">The last try didn&apos;t work. Please try again.</p>}
        <form
          className="max-w-xl space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            makeReport(false)
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="consent-id">
              Consent ID <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="consent-id"
              value={consentId}
              onChange={(e) => {
                setConsentId(e.target.value)
                setError('')
                setNothingFound(false)
              }}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={Boolean(error)}
              aria-describedby="consent-id-help consent-id-error"
              className="text-base sm:text-sm"
            />
            <p id="consent-id-help" className="text-sm text-muted-foreground">
              This is the only way to find someone&apos;s cookie choice. Most visitors won&apos;t have one, because the banner doesn&apos;t show it to them. Without it, the report explains what is saved and why their choice can&apos;t be found.
            </p>
          </div>

          <div id="consent-id-error" role="alert">
            {error && (
              <p className="flex items-start gap-2 text-sm text-destructive">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}{nothingFound && ' Check it for typing mistakes.'}</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
              {nothingFound ? 'Search again' : consentId.trim() ? 'Search and make report' : 'Make report'}
            </Button>
            {nothingFound && (
              <Button type="button" variant="outline" disabled={busy} onClick={() => makeReport(true)}>
                Make a report that says so
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
