'use client'

import { TeamSettings } from '@/components/dashboard/team-settings'
import { DashboardLayout } from '@/components/dashboard/dashboard-layout'
import { Button } from '@/components/ui/button'
import { ArrowLeft } from 'lucide-react'
import { useRouter } from 'next/navigation'

export default function TeamSettingsPage() {
  const router = useRouter()

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6 lg:p-8">
        <Button variant="ghost" size="sm" onClick={() => router.back()} className="-ml-3">
          <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
          Back
        </Button>
        <TeamSettings />
      </div>
    </DashboardLayout>
  )
}
