'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react'
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button, buttonVariants } from '@/components/ui/button'
import type { Receipt } from '@/lib/billing'
import {
  cancelWords, cardExpiry, cardName, doneLine, isBehind, kindOf, money, nextLine, planName, priceLine, problemOf, switchFor, viewsLine, type Problem,
} from '@/lib/billing-copy'
import { LOYALTY_YEARLY_USD, PLAN_SETTINGS, TOPUP_USD, formatUsd, formatViews } from '@/lib/plan-settings'
import type { UsageSummary } from '@/lib/plan-usage'
import { dayAndYear } from '@/lib/usage-copy'
import { cn } from '@/lib/utils'
import type { useBilling } from './use-billing'
import { useCheckout } from './use-checkout'

const card = 'rounded-lg border border-border bg-card shadow-sm'
const HAND = 'support@cookie-banner.ca'
type DoneStep = Parameters<typeof doneLine>[0]

/** Billing for the person who pays: what is wrong, then one line per fact with the button that changes it, then receipts. */
export function BillingView({ usage, billing: asked, refreshUsage }: { usage: UsageSummary; billing: ReturnType<typeof useBilling>; refreshUsage: () => Promise<void> }) {
  const { take, busy, refresh } = asked
  const billing = asked.status === 'ready' ? asked.billing : null
  const plan = billing?.plan ?? null
  const kind = kindOf(usage, billing)
  const checkout = useCheckout()
  const [did, setDid] = useState<DoneStep | null>(null)
  useReturn(setDid, take)

  const behind = isBehind(usage, plan) && !plan?.owed
  useSettling(behind, refreshUsage)
  const paying = useOpenBill(Boolean(plan?.owed), useCallback(async () => { await Promise.all([refresh(), refreshUsage()]) }, [refresh, refreshUsage]))
  const done = did ? doneLine(did, usage, plan) : paying ? doneLine('pay', usage, plan) : null

  const problem = problemOf(usage, plan)
  const other = switchFor(usage, plan)
  const price = kind === 'by hand' && !plan ? null : priceLine(usage, plan)
  const next = plan && nextLine(plan)
  const expiry = plan?.card && cardExpiry(plan.card)
  const views = viewsLine(usage)
  const steady = Boolean(plan && !plan.ends && !plan.waiting)
  const canChange = kind === 'free' || (kind === 'billed' && steady && !plan?.owed && usage.plan) || (kind === 'unknown' && !usage.ends)
  const pack = { topups: 1, from: 'billing' as const }

  const step = async (what: 'keep' | 'stay') => {
    if ((await take(what)) !== 'done') return
    setDid(what)
    void refreshUsage()
  }

  return (
    <div className="space-y-6">
      <div className="space-y-6 empty:hidden">
        <div role="status" className="empty:hidden">
          {done ? <p className="flex items-start gap-2.5 text-sm font-medium"><CheckCircle2 className="mt-px h-[1.125rem] w-[1.125rem] shrink-0 text-primary" aria-hidden="true" />{done}</p> : null}
        </div>
        {problem ? (
          <Top problem={problem}>
            {problem.action?.kind === 'pay' ? (
              <Button asChild><a href={problem.action.url} target="_blank" rel="noopener noreferrer">{problem.action.label}<span className="sr-only"> (opens in a new tab)</span></a></Button>
            ) : problem.action ? (
              <Button variant="outline" className="h-auto min-h-10 whitespace-normal" aria-disabled={busy !== null} onClick={() => step(problem.action!.kind as 'keep' | 'stay')}>
                {busy === problem.action.kind ? 'One moment' : problem.action.label}
              </Button>
            ) : null}
          </Top>
        ) : null}
        {asked.status === 'error' ? (
          <Top problem={{ tone: 'warn', title: "We can't reach Stripe right now", body: 'They handle our payments. Your plan and your banner are not affected.' }}>
            <Button variant="outline" onClick={asked.retry}>Try again</Button>
          </Top>
        ) : null}
        <p role="alert" className="text-sm font-medium text-destructive empty:hidden dark:text-red-400">{asked.error || checkout.error}</p>
      </div>

      <section className={card} aria-label="Your plan">
        <dl className="divide-y divide-border">
          <Row term="Plan" action={
            kind === 'lifetime' ? <Button variant="outline" asChild><Link href="/upgrade">See the yearly offer</Link></Button>
              : canChange ? <Button variant={kind === 'free' ? 'default' : 'outline'} asChild><Link href="/upgrade">{kind === 'free' ? 'See plans' : 'Change plan'}</Link></Button> : null
          }>
            {planName(usage)}
            {kind === 'lifetime' ? <Small>Yours for life. Features we add later are {formatUsd(LOYALTY_YEARLY_USD)} a year.</Small> : null}
            {kind === 'by hand' ? <Small>Set up by hand. To change it, email <a className="underline underline-offset-4" href={`mailto:${HAND}`}>{HAND}</a>.</Small> : null}
            {usage.ownsLifetime && kind !== 'lifetime' ? <Small>On top of the Pro you own for life.</Small> : null}
          </Row>
          {price && kind !== 'free' ? (
            <Row term="Price" action={other ? (
              <Button variant="outline" aria-disabled={checkout.opening} onClick={() => checkout.buy({ ...other.offer, from: 'billing' })}>
                {checkout.busy({ ...other.offer, from: 'billing' }) ? 'Opening Stripe' : other.label}
              </Button>
            ) : null}>
              {price}
              {other ? <Small>{other.why}</Small> : null}
            </Row>
          ) : null}
          {next ? <Row term="Next charge">{next}</Row> : null}
          {plan && !plan.ends ? (
            <Row term="Card" action={<Button variant="outline" aria-disabled={busy !== null} onClick={() => take('card')}>{busy === 'card' ? 'Opening Stripe' : 'Update card'}</Button>}>
              {plan.card ? cardName(plan.card) : 'No card saved'}
              {expiry ? <Small warn={expiry.expired}>{expiry.text}</Small> : null}
            </Row>
          ) : null}
          <Row term="Views" action={usage.limit && usage.plan ? (
            <Button variant="outline" aria-disabled={checkout.opening} onClick={() => checkout.buy(pack)}>
              {checkout.busy(pack) ? 'Opening Stripe' : `Add ${formatViews(PLAN_SETTINGS[usage.plan].topupViews)} for ${formatUsd(TOPUP_USD)}`}
            </Button>
          ) : null}>
            {views.main}
            <Small>{views.more ? `${views.more.replace(/\.$/, '')}. ` : ''}<Link href="/dashboard/usage" className="underline underline-offset-4 hover:text-foreground">See usage</Link></Small>
          </Row>
          {plan && usage.plan && !plan.ends ? (
            <Row term="Cancel" action={plan.waiting || plan.owed ? null : <CancelButton words={cancelWords(usage, plan)} busy={busy === 'cancel'} go={() => take('cancel')} />}>
              <span className="font-normal">{plan.waiting ? 'To cancel, call off the change above first.' : plan.owed ? <>Pay the bill above first. To cancel without paying it, email <a className="underline underline-offset-4" href={`mailto:${HAND}`}>{HAND}</a>.</> : `You'd keep your plan until ${plan.until ? dayAndYear(plan.until) : 'the end of what you paid for'}.`}</span>
            </Row>
          ) : null}
        </dl>
      </section>

      {billing ? <Receipts receipts={billing.receipts} /> : null}
    </div>
  )
}

/** Back from a step at Stripe: says it was done, and takes the note out of the address so a reload doesn't say it again. */
function useReturn(setDid: (step: DoneStep) => void, take: ReturnType<typeof useBilling>['take']) {
  const looked = useRef(false)
  useEffect(() => {
    if (looked.current) return
    looked.current = true
    const done = new URLSearchParams(window.location.search).get('done')
    if (done !== 'card' && done !== 'cancel' && done !== 'change') return
    window.history.replaceState(null, '', window.location.pathname)
    if (done === 'card') void take('card-used').then((result) => result === 'done' && setDid('card'))
    else setDid(done)
  }, [setDid, take])
}

/** Stripe already has the new plan. Ours follows once its message is in, mostly within seconds. */
function useSettling(behind: boolean, refreshUsage: () => Promise<void>) {
  useEffect(() => {
    if (!behind) return
    let tries = 0
    const timer = setInterval(() => {
      if (++tries > 10) return clearInterval(timer)
      void refreshUsage()
    }, 2500)
    return () => clearInterval(timer)
  }, [behind, refreshUsage])
}

/** A bill is paid in another tab, and Stripe doesn't send anyone back from there. True once one was open here. */
function useOpenBill(open: boolean, refresh: () => Promise<void>): boolean {
  const [was, setWas] = useState(open)
  useEffect(() => {
    if (!open) return
    setWas(true)
    const back = () => { if (document.visibilityState === 'visible') void refresh() }
    document.addEventListener('visibilitychange', back)
    window.addEventListener('focus', back)
    return () => {
      document.removeEventListener('visibilitychange', back)
      window.removeEventListener('focus', back)
    }
  }, [open, refresh])
  return was
}

function Top({ problem, children }: { problem: Pick<Problem, 'tone' | 'title' | 'body'>; children?: ReactNode }) {
  const urgent = problem.tone === 'urgent'
  const Icon = urgent ? AlertCircle : AlertTriangle
  return (
    <section aria-label={problem.title} className={cn('flex flex-col gap-4 rounded-lg border bg-card p-5 sm:flex-row sm:items-center sm:justify-between', urgent ? 'border-destructive' : 'border-foreground/40')}>
      <div className="flex items-start gap-3">
        <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', urgent && 'text-destructive')} aria-hidden="true" />
        <div>
          <h2 className="text-balance font-medium">{problem.title}</h2>
          <p className="mt-1 text-pretty text-sm text-muted-foreground">{problem.body}</p>
        </div>
      </div>
      <div className="shrink-0 pl-8 empty:hidden sm:pl-0">{children}</div>
    </section>
  )
}

const Small = ({ children, warn = false }: { children: ReactNode; warn?: boolean }) => (
  <span className={cn('mt-0.5 block text-pretty text-sm font-normal', warn ? 'text-destructive dark:text-red-400' : 'text-muted-foreground')}>{children}</span>
)

/** What it is, how it stands, and the one button that changes it. */
function Row({ term, action, children }: { term: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-1 px-5 py-4 sm:min-h-[4.5rem] sm:grid-cols-[7rem_1fr_auto] sm:items-center sm:px-6">
      <dt className="text-sm text-muted-foreground">{term}</dt>
      <dd className="min-w-0 font-medium tabular-nums">{children}</dd>
      {action ? <dd className="mt-2 sm:mt-0 sm:[&>*]:w-44">{action}</dd> : null}
    </div>
  )
}

function CancelButton({ words, busy, go }: { words: { title: string; body: string }; busy: boolean; go: () => Promise<string> }) {
  const [open, setOpen] = useState(false)
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild><Button variant="outline">Cancel plan</Button></AlertDialogTrigger>
      <AlertDialogContent className="w-[calc(100%-2rem)] rounded-lg">
        <AlertDialogHeader className="text-left">
          <AlertDialogTitle>{words.title}</AlertDialogTitle>
          <AlertDialogDescription className="text-pretty">{words.body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-3 sm:gap-0">
          <AlertDialogCancel className={buttonVariants({ variant: 'outline' })}>Keep my plan</AlertDialogCancel>
          {/* Stays open while Stripe's page loads. Closes when that fails, because the page says why. */}
          <Button variant="destructive" aria-disabled={busy} onClick={async () => { if ((await go()) === 'failed') setOpen(false) }}>{busy ? 'Opening Stripe' : 'Go on to cancel'}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

const FIRST = 6

function Receipts({ receipts }: { receipts: Receipt[] }) {
  const [all, setAll] = useState(false)
  const shown = all ? receipts : receipts.slice(0, FIRST)
  return (
    <section className={cn(card, 'p-5 sm:p-6')} aria-labelledby="receipts">
      <h2 id="receipts" className="font-medium">Receipts</h2>
      {receipts.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No receipts yet.</p> : (
        <table className="mt-3 w-full text-sm">
          <caption className="sr-only">Receipts, newest first</caption>
          <thead className="sr-only"><tr><th scope="col">Date</th><th scope="col">For</th><th scope="col">Amount</th><th scope="col">Receipt</th></tr></thead>
          <tbody className="divide-y divide-border">
            {shown.map((r) => (
              // On a phone what it was for goes under the date.
              <tr key={r.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4 gap-y-0.5 py-3 sm:table-row">
                <th scope="row" className="whitespace-nowrap text-left font-medium tabular-nums sm:py-2.5 sm:pr-6">{dayAndYear(r.on)}</th>
                <td className="order-last col-span-3 min-w-0 break-words text-muted-foreground sm:w-full sm:py-2.5 sm:pr-6">{r.what}</td>
                <td className="text-right tabular-nums sm:py-2.5 sm:pr-6">{money(r)}</td>
                <td className="text-right">
                  {r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" className="-my-2 inline-flex min-h-10 min-w-10 items-center justify-end text-primary underline underline-offset-4">Open<span className="sr-only"> the receipt of {dayAndYear(r.on)} (opens in a new tab)</span></a> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {receipts.length > FIRST && !all ? <Button variant="ghost" className="mt-3" onClick={() => setAll(true)}>Show all {receipts.length}</Button> : null}
    </section>
  )
}
