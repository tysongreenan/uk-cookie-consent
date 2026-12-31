'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { SUPPORT_EMAIL, SUPPORT_MAX, TRAP_FIELD, checkSupport, type SupportErrors, type SupportMessage } from '@/lib/support-message'
import { cn } from '@/lib/utils'

const GIVE_UP_MS = 15_000
const FIELDS = ['email', 'website', 'message'] as const
const address = <a href={`mailto:${SUPPORT_EMAIL}`} className="whitespace-nowrap text-primary underline underline-offset-4">{SUPPORT_EMAIL}</a>
const box = 'border-muted-foreground/60 bg-background text-base aria-[invalid=true]:border-destructive'

export function SupportForm() {
  const id = useId()
  const form = useRef<HTMLFormElement>(null)
  const done = useRef<HTMLHeadingElement>(null)
  const [step, setStep] = useState<'ready' | 'sending' | 'sent' | 'failed' | 'unsure'>('ready')
  const [errors, setErrors] = useState<SupportErrors>({})
  // Pressed before the page has loaded, Send would open the bare answer and lose the text.
  const [loaded, setLoaded] = useState(false)
  useEffect(() => setLoaded(true), [])

  // The form is gone then, so put people where the answer is.
  useEffect(() => { if (step === 'sent') done.current?.focus() }, [step])

  function complain(found: SupportErrors) {
    setErrors(found)
    setStep('ready')
    const first = FIELDS.find((name) => found[name])
    if (first) (form.current?.elements.namedItem(first) as HTMLElement | null)?.focus()
  }

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (step === 'sending') return
    const typed = Object.fromEntries(new FormData(event.currentTarget))
    const { value, errors: found } = checkSupport(typed)
    if (found) return complain(found)
    setErrors({})
    setStep('sending')
    // Older Safari has no AbortSignal.timeout.
    const stop = new AbortController()
    const timer = setTimeout(() => stop.abort(), GIVE_UP_MS)
    try {
      const response = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...value, [TRAP_FIELD]: typed[TRAP_FIELD] }),
        signal: stop.signal,
      })
      if (response.ok) return setStep('sent')
      const answer = await response.json().catch(() => null)
      if (answer?.errors) return complain(answer.errors)
      setStep('failed')
    } catch {
      // No answer: it may have gone, or not.
      setStep('unsure')
    } finally {
      clearTimeout(timer)
    }
  }

  const field = (name: keyof SupportMessage) => ({
    id: `${id}-${name}`,
    name,
    maxLength: SUPPORT_MAX[name],
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
    onChange: () => { if (errors[name]) setErrors({ ...errors, [name]: undefined }) },
  })
  const problem = (name: keyof SupportMessage) =>
    errors[name] ? <p id={`${id}-${name}-error`} className="mt-1.5 text-sm text-destructive dark:text-red-400">{errors[name]}</p> : null

  return (
    <section aria-labelledby={`${id}-title`} className="mt-6 grid gap-6 rounded-lg border border-border bg-card p-5 md:grid-cols-[1fr_1.6fr] md:gap-8 md:p-8">
      {step === 'sent' ? (
        <div className="md:col-span-2">
          <h3 ref={done} id={`${id}-title`} tabIndex={-1} className="text-xl font-medium outline-none">Message sent</h3>
          <p className="mt-2 text-pretty text-muted-foreground">Our support team will answer by email.</p>
        </div>
      ) : (
        <>
          <div>
            <h3 id={`${id}-title`} className="text-xl font-medium">Still have a question?</h3>
            <p className="mt-2 text-pretty text-muted-foreground">Send us a message, or email {address}.</p>
          </div>
          {/* Recordings and click tracking leave this form alone. */}
          <form ref={form} method="post" action="/api/support" onSubmit={send} noValidate aria-labelledby={`${id}-title`} className="ph-no-capture sentry-block grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor={`${id}-email`} className="mb-2 block">Email</Label>
                <Input {...field('email')} type="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} required className={cn(box, 'h-11')} />
                {problem('email')}
              </div>
              <div>
                <Label htmlFor={`${id}-website`} className="mb-2 block">Website <span className="font-normal text-muted-foreground">(optional)</span></Label>
                <Input {...field('website')} type="text" inputMode="url" autoComplete="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} className={cn(box, 'h-11')} />
                {problem('website')}
              </div>
            </div>
            <div>
              <Label htmlFor={`${id}-message`} className="mb-2 block">Message</Label>
              <Textarea {...field('message')} rows={4} required className={cn(box, 'min-h-28')} />
              {problem('message')}
            </div>
            <div className="hidden" aria-hidden="true">
              <label htmlFor={`${id}-trap`}>Leave this empty</label>
              <input id={`${id}-trap`} name={TRAP_FIELD} type="text" tabIndex={-1} autoComplete="off" />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
              <Button type="submit" size="lg" disabled={!loaded} aria-disabled={step === 'sending'} className="w-full shrink-0 sm:w-auto">
                {/* Both labels take part in the width, so the button never changes size. */}
                <span className="grid">
                  <span className={cn('col-start-1 row-start-1', step === 'sending' && 'invisible')}>Send</span>
                  <span className={cn('col-start-1 row-start-1', step !== 'sending' && 'invisible')}>Sending</span>
                </span>
              </Button>
              <p role="alert" className="text-pretty text-sm font-medium empty:hidden">
                {step === 'failed' ? <>That didn&apos;t send. Try again later, or email {address}.</> : null}
                {step === 'unsure' ? <>We can&apos;t tell if that was sent. Check your connection, or email {address}.</> : null}
              </p>
            </div>
          </form>
        </>
      )}
    </section>
  )
}
