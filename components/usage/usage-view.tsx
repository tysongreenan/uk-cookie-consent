'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import Link from 'next/link'
import { InfoTip } from '@/components/pricing/info-tip'
import { Button } from '@/components/ui/button'
import { LOYALTY_YEARLY_USD, PLAN_SETTINGS, TOPUP_USD, formatUsd, formatViews, planLabelFor } from '@/lib/plan-settings'
import { VIEW_EXPLAINED, overLine } from '@/lib/plan-copy'
import { dayAndYear, dueLine, endLine, formatCount, formatPace, limitWords, longDay, monthName, noticeFor, paysWords, percentUsed, renewLine, resetDay, yearExplained, yearGone } from '@/lib/usage-copy'
import type { UsageSummary } from '@/lib/plan-usage'
import { cn } from '@/lib/utils'
import { NoticeBox, StepButton } from './usage-notice'
import { useCheckout } from './use-checkout'
import type { UsageAnswer } from './use-usage'

const card = 'rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6'

/** Everything about one account's views, in the order people ask: how much, until when, what now, then history. */
export function UsageView({ answer }: { answer: UsageAnswer }) {
  const { usage, access, ownerName } = answer
  if (!usage) {
    return (
      <div className={card}>
        <p className="font-medium">Views are managed by {ownerName || 'the workspace owner'}</p>
        <p className="mt-1 max-w-[65ch] text-sm text-muted-foreground">Only the owner and admins of this workspace can see its views and plan. Ask them if your banner has stopped.</p>
      </div>
    )
  }
  const owner = access === 'owner'
  const notice = noticeFor(usage)
  return (
    <div className="space-y-6">
      {!owner ? <p className="text-sm text-muted-foreground">This workspace runs on {ownerName || 'the owner'}&apos;s plan. Only they can change it or add views.</p> : null}
      {notice ? <NoticeBox notice={notice}>{owner ? <StepButton usage={usage} /> : null}</NoticeBox> : null}
      <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
        <ThisPeriod usage={usage} />
        <div className="grid gap-6">
          {usage.limit ? <Balance usage={usage} owner={owner} /> : null}
          <YourPlan usage={usage} owner={owner} />
        </div>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <BarTable
          title="Month by month"
          head={['Month', 'Views']}
          rows={[...usage.months].reverse().map(({ month, views }, i) => ({ key: month, label: i ? monthName(month) : `${monthName(month)}, so far`, views }))}
          about={usage.about}
        />
        <BarTable
          // Their own month starts on another day; this list goes by the calendar.
          title={usage.billing === 'month' ? `Banners in ${monthName(usage.months[usage.months.length - 1].month)}` : 'Banners this month'}
          head={['Banner', 'Views']}
          empty={<>No banner yet. <Link href="/dashboard/builder" className="text-primary underline underline-offset-4">Make your first one</Link>.</>}
          rows={[
            ...usage.banners.map(({ id, name, views }) => ({ key: id, label: name, views })),
            ...(usage.deletedBannerViews > 0 ? [{ key: 'deleted', label: 'Deleted banners', views: usage.deletedBannerViews }] : []),
          ]}
          about={usage.about}
        />
      </div>
      {usage.topups.length ? <TopUps usage={usage} /> : null}
    </div>
  )
}

/** The month on Free and on plans without a limit, the billing year or month on a paid plan. */
function ThisPeriod({ usage }: { usage: UsageSummary }) {
  const { used, limit, plan, about, period } = usage
  const isYear = period.kind === 'year'
  const pace = usage.monthlyPace
  return (
    <section className={card} aria-labelledby="this-period">
      <div className="flex items-center gap-1">
        <h2 id="this-period" className="font-medium">{isYear ? 'This year' : 'This month'}</h2>
        <InfoTip label="What is a view?">
          <p>{VIEW_EXPLAINED}</p>
          {about ? <p className="mt-2">Busy banners report one view in 20, so these numbers are close, not exact.</p> : null}
        </InfoTip>
      </div>
      <p className="mt-3 text-pretty text-lg tabular-nums">
        <span className="text-3xl font-medium">{about ? 'About ' : ''}{formatCount(used, about)}</span>
        {' '}<span className="inline-block">{limit ? `of ${formatViews(limit.included)} views` : used === 1 ? 'view' : 'views'}</span>
      </p>
      {limit ? <Meter used={used} included={limit.included} about={about} urgent={noticeFor(usage)?.tone === 'urgent'} period={period} /> : null}
      <dl className="mt-5 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
        {limit ? (
          <>
            <Fact term="Left">
              {formatCount(limit.left, about)}
              {limit.topupLeft ? <Small>{limit.topupLeft >= limit.left ? 'All of them are extra views.' : `${formatViews(limit.topupLeft)} of them are extra views.`}</Small> : null}
            </Fact>
            <Fact term="Starts again">{resetDay(usage)}<Small>Then you have {limitWords(plan!, usage.billing)}.</Small></Fact>
          </>
        ) : null}
        <Fact term="At your pace">
          {pace === null ? 'Too early to say' : `${formatPace(pace).replace('about', 'About')} a month`}
          <Small>
            {pace === null
              ? `We need ${isYear ? 'two full weeks' : 'three full days'} of views first.`
              : limit?.runsOutOn
                ? `Your views run out around ${isYear ? dayAndYear(limit.runsOutOn) : longDay(limit.runsOutOn)}.`
                : limit && limit.left > 0
                  ? isYear ? 'Your views last the whole year.' : 'Enough until your views start again.'
                  : `From the last ${isYear ? '90 days' : 'two weeks'}.`}
          </Small>
        </Fact>
        {/* Once they are used up, the notice above says what happens. */}
        {limit && plan && !['over', 'stopped'].includes(limit.status) ? <Fact term="If views run out"><span className="font-normal">{overLine(plan)}</span></Fact> : null}
      </dl>
      {limit && period.paid ? <p className="mt-4 max-w-[65ch] text-pretty text-sm text-muted-foreground">{yearExplained(usage)}</p> : null}
    </section>
  )
}

function Meter({ used, included, about, urgent, period }: { used: number; included: number; about: boolean; urgent: boolean; period: UsageSummary['period'] }) {
  const share = percentUsed(used, included)
  const gone = period.kind === 'year' ? yearGone(period) : null
  return (
    <div className="mt-3">
      <div
        role="meter"
        aria-label={`Views used this ${period.kind}`}
        aria-valuemin={0}
        aria-valuemax={included}
        aria-valuenow={Math.min(used, included)}
        aria-valuetext={`${about ? 'About ' : ''}${formatCount(used, about)} of ${formatViews(included)} views, ${share}%`}
        className="h-2.5 overflow-hidden rounded-full bg-foreground/10 forced-colors:border"
      >
        <div className={cn('h-full rounded-full forced-colors:bg-[CanvasText]', urgent ? 'bg-destructive' : 'bg-primary')} style={{ width: `${used > 0 ? Math.max(1, Math.min(100, share)) : 0}%` }} />
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground tabular-nums">{share}% used{gone === null ? '' : `, ${gone}% of the year gone`}</p>
    </div>
  )
}

const Small = ({ children }: { children: ReactNode }) => <span className="mt-0.5 block text-pretty font-normal text-muted-foreground">{children}</span>
const Fact = ({ term, children }: { term: string; children: ReactNode }) => (
  <div><dt className="text-muted-foreground">{term}</dt><dd className="mt-0.5 font-medium tabular-nums">{children}</dd></div>
)

/** Views they bought on top of the plan. The emails link here with ?add=1, which opens the payment page at once. */
function Balance({ usage, owner }: { usage: UsageSummary; owner: boolean }) {
  const { buy, busy, error } = useCheckout()
  const { plan, limit } = usage
  const one = { topups: 1 }
  const canAdd = owner && limit !== null && plan !== null
  const opened = useRef(false)
  useEffect(() => {
    if (!canAdd || opened.current || new URLSearchParams(window.location.search).get('add') !== '1') return
    opened.current = true
    // Without this, Back from Stripe would open it again.
    window.history.replaceState(null, '', '/dashboard/usage')
    void buy({ topups: 1 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAdd])
  if (!limit || !plan) return null
  return (
    <section className={card} aria-labelledby="your-balance">
      <h2 id="your-balance" className="font-medium">Your balance</h2>
      <p className="mt-3 text-lg font-medium tabular-nums">{formatViews(limit.topupLeft)} extra views</p>
      <p className="mt-1 text-pretty text-sm text-muted-foreground">
        {limit.topupUsed ? `${formatViews(limit.topupUsed)} used this ${usage.period.kind}. ` : ''}Used after the views in your plan. They don’t expire.
      </p>
      {canAdd ? (
        <Button variant="outline" onClick={() => buy(one)} aria-disabled={busy(one)} className="mt-4 h-auto min-h-10 w-full whitespace-normal">
          {busy(one) ? 'Opening payment page' : `Add ${formatViews(PLAN_SETTINGS[plan].topupViews)} views for ${formatUsd(TOPUP_USD)}`}
        </Button>
      ) : null}
      <p role="alert" className="mt-2 text-sm font-medium text-destructive empty:hidden">{error}</p>
    </section>
  )
}

/** What they are on, and where to change it. */
function YourPlan({ usage, owner }: { usage: UsageSummary; owner: boolean }) {
  const { plan, limit } = usage
  const lifetime = usage.planTier === 'pro_lifetime' || usage.planTier === 'pro'
  const ending = dueLine(usage) ?? endLine(usage)
  return (
    <section className={card} aria-labelledby="your-plan">
      <h2 id="your-plan" className="font-medium">Your plan</h2>
      <p className="mt-3 text-lg font-medium">{plan ? planLabelFor(plan) : lifetime ? 'Pro, bought once' : 'Custom plan'}</p>
      <p className="mt-1 text-pretty text-sm text-muted-foreground">
        {lifetime
          ? `You keep everything you bought, and there is no view limit. Features we add later are ${formatUsd(LOYALTY_YEARLY_USD)} a year for you.`
          : !plan
            ? 'There is no view limit on your plan.'
            : `${paysWords(usage)}${limit ? `, ${limitWords(plan, usage.billing)}` : ''}.${renewLine(usage) ? ` ${renewLine(usage)}` : ''}${usage.ownsLifetime ? ` There is no view limit, because you own Pro for life.${usage.ends ? '' : ' If you cancel, you go back to that.'}` : ''}`}
      </p>
      {ending ? <p className="mt-3 text-pretty text-sm font-medium">{ending}</p> : null}
      {/* The notice says it too, for someone who would go over. */}
      {usage.limitFrom && plan && !noticeFor(usage) ? (
        <p className="mt-3 text-pretty text-sm">From {longDay(usage.limitFrom)}, your plan includes {limitWords(plan)}. Nothing changes before then.</p>
      ) : null}
      {owner ? (
        <div className="mt-5 flex flex-col gap-2">
          {plan || lifetime ? (
            <Button variant="outline" asChild><Link href="/upgrade">{lifetime ? 'See the yearly offer' : 'Compare or change plan'}</Link></Button>
          ) : null}
          <Link href="/dashboard/settings#billing" className="inline-flex min-h-10 items-center self-start text-sm text-primary underline underline-offset-4">
            {plan === 'free' || lifetime ? 'Receipts' : usage.ends ? 'Receipts, or turn your plan back on' : 'Receipts, card and cancelling'}
          </Link>
        </div>
      ) : null}
    </section>
  )
}

function BarTable({ title, head, rows, empty, about }: {
  title: string; head: [string, string]; rows: { key: string; label: string; views: number }[]; empty?: ReactNode; about: boolean
}) {
  const most = Math.max(1, ...rows.map((r) => r.views))
  return (
    <section className={card}>
      <h2 className="font-medium">{title}</h2>
      {rows.length ? (
        <div className={cn('mt-3', rows.length > 13 && 'max-h-[38rem] overflow-y-auto')} {...(rows.length > 13 ? { tabIndex: 0, role: 'region', 'aria-label': title } : {})}>
          <table className="w-full table-fixed text-sm">
            <caption className="sr-only">{title}</caption>
            <colgroup><col /><col className={about ? 'w-32' : 'w-24'} /></colgroup>
            <thead className="sr-only"><tr><th scope="col">{head[0]}</th><th scope="col">{head[1]}</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>
                  <th scope="row" className="py-2 pr-4 text-left font-normal">
                    <span className="block truncate" title={row.label}>{row.label}</span>
                    <span aria-hidden="true" className="mt-1.5 block h-1.5 rounded-full bg-foreground/10">
                      <span className="block h-full rounded-full bg-primary" style={{ width: `${(row.views / most) * 100}%` }} />
                    </span>
                  </th>
                  <td className="py-2 text-right align-bottom font-medium tabular-nums">{about && row.views >= 1000 ? 'about ' : ''}{formatCount(row.views, about && row.views >= 1000)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="mt-3 text-sm text-muted-foreground">{empty}</p>}
    </section>
  )
}

function TopUps({ usage }: { usage: UsageSummary }) {
  return (
    <section className={card}>
      <h2 className="font-medium">Extra views you bought</h2>
      <table className="mt-3 w-full text-sm">
        <caption className="sr-only">Extra views you bought</caption>
        <thead>
          <tr className="border-b border-border text-left text-muted-foreground">
            <th scope="col" className="pb-2 font-normal">Date</th>
            <th scope="col" className="pb-2 text-right font-normal">Views</th>
            <th scope="col" className="pb-2 text-right font-normal">Paid</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border tabular-nums">
          {usage.topups.map((t) => (
            <tr key={t.date}>
              <td className="py-2.5">{longDay(t.date)}, {t.date.slice(0, 4)}</td>
              <td className="py-2.5 text-right">
                {formatViews(t.views)}
                {t.refunded ? <span className="block text-muted-foreground">{t.refunded >= t.views ? 'Refunded' : `${formatViews(t.refunded)} refunded`}</span> : null}
              </td>
              <td className="py-2.5 text-right">{(t.cents / 100).toLocaleString('en-US', { style: 'currency', currency: t.currency })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
