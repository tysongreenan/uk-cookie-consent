'use client'

import { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { CalendarDays } from 'lucide-react'

type Setting = { included: boolean; on: boolean }

/** Settings, Business: the monthly report on or off. It belongs to the account that has the plan. */
export function MonthlyReportSetting() {
  const [setting, setSetting] = useState<Setting | null>(null)
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    // The email's page links here, and this card is drawn after the browser looked for it.
    if (window.location.hash === '#monthly-report') document.getElementById('monthly-report')?.scrollIntoView()
    fetch('/api/account/monthly-report')
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then(setSetting)
      .catch(() => setFailed(true))
  }, [])

  const change = async (on: boolean) => {
    if (!setting || saving) return
    const before = setting
    setSaving(true)
    setSetting({ ...setting, on })
    try {
      const response = await fetch('/api/account/monthly-report', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on }) })
      if (!response.ok) throw new Error(String(response.status))
      toast.success(on ? 'Monthly report is on' : 'Monthly report is off')
    } catch {
      setSetting(before)
      toast.error("That didn't save. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  const someoneElses = setting !== null && !setting.included
  return (
    <Card id="monthly-report" className="scroll-mt-6 shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center text-lg">
          <CalendarDays className="mr-2 h-5 w-5" aria-hidden="true" />
          Monthly report
        </CardTitle>
      </CardHeader>
      <CardContent className="flex items-center justify-between gap-4">
        <Label htmlFor="monthly-report-switch" className="text-pretty font-normal leading-relaxed text-muted-foreground">
          {failed
            ? "We couldn't load this setting. Refresh the page to try again."
            : someoneElses
              ? "This workspace's report goes to its owner."
              : 'An email at the start of each month: your views and how many people accepted.'}
        </Label>
        {someoneElses || failed ? null : (
          <Switch id="monthly-report-switch" checked={setting?.on ?? true} disabled={!setting} aria-busy={saving} onCheckedChange={change} />
        )}
      </CardContent>
    </Card>
  )
}
