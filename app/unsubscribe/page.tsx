import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import { Footer } from '@/components/landing/footer'
import { Header } from '@/components/landing/header'
import { Button } from '@/components/ui/button'
import { accountFromLink, offersOffQuery } from '@/lib/report-link'
import { offersSetting } from '@/lib/traffic-check'

export const metadata: Metadata = { title: 'Unsubscribe', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

/** Where "Unsubscribe" in an offer leads. Opening it changes nothing; the button does. Without a link of ours there is no page. */
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { a, s, failed } = await searchParams
  const account = accountFromLink(a, s, 'offers-off')
  if (!account) notFound()
  const setting = await offersSetting(createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || ''), account)
  const on = setting?.on ?? false
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-20 sm:px-6 md:py-28">
        <h1 className="mb-4 text-balance text-3xl font-semibold tracking-tight md:text-4xl">{on ? 'Unsubscribe?' : "You're unsubscribed"}</h1>
        <p className="mb-8 text-pretty text-lg text-muted-foreground">
          {on ? "We won't email you about plans again." : "We won't email you about plans."} Emails about your account and your view limit still come.
        </p>
        {on ? (
          <>
            {failed ? <p role="alert" className="mb-6 text-destructive">That didn&apos;t work. Please try again.</p> : null}
            <form method="post" action={`/api/unsubscribe?${offersOffQuery(account)}`}>
              <Button type="submit">Unsubscribe</Button>
            </form>
          </>
        ) : null}
      </main>
      <Footer />
    </div>
  )
}
