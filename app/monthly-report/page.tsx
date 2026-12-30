import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import { Footer } from '@/components/landing/footer'
import { Header } from '@/components/landing/header'
import { Button } from '@/components/ui/button'
import { reportSetting } from '@/lib/monthly-report'
import { newPricingOn } from '@/lib/plan-settings'
import { accountFromLink, reportOffQuery } from '@/lib/report-link'

export const metadata: Metadata = { title: 'Monthly report', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

const SETTINGS = '/dashboard/settings#monthly-report'

/** Where "Turn it off" in the monthly report leads. Opening it changes nothing; the button does. */
export default async function MonthlyReportPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!newPricingOn()) notFound()
  const { a, s, failed } = await searchParams
  const account = accountFromLink(a, s)
  const setting = account
    ? await reportSetting(createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || ''), account)
    : null
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-20 sm:px-6 md:py-28">
        {!account || !setting ? (
          <>
            <Title>This link doesn&apos;t work</Title>
            <Text>Part of it may be missing. You can turn the monthly report off in Settings.</Text>
            <Button asChild><Link href={SETTINGS}>Open Settings</Link></Button>
          </>
        ) : setting.on ? (
          <>
            <Title>Turn off the monthly report?</Title>
            <Text>You won&apos;t get this email again. Emails about your plan and your views still come.</Text>
            {failed ? <p role="alert" className="mb-6 text-destructive">That didn&apos;t work. Please try again.</p> : null}
            <form method="post" action={`/api/monthly-report/off?${reportOffQuery(account)}`}>
              <Button type="submit">Turn it off</Button>
            </form>
          </>
        ) : (
          <>
            <Title>The monthly report is off</Title>
            <Text>{setting.included ? 'You can turn it back on in Settings.' : "You won't get it again."}</Text>
            {setting.included ? <Button variant="outline" asChild><Link href={SETTINGS}>Open Settings</Link></Button> : null}
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}

const Title = ({ children }: { children: React.ReactNode }) => <h1 className="mb-4 text-balance text-3xl font-semibold tracking-tight md:text-4xl">{children}</h1>
const Text = ({ children }: { children: React.ReactNode }) => <p className="mb-8 text-pretty text-lg text-muted-foreground">{children}</p>
