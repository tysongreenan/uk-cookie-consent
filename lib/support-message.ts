/** The "Still have a question?" form on the pricing page. The page and app/api/support use the same rules. */

export const SUPPORT_EMAIL = 'support@cookie-banner.ca'
export const SUPPORT_MAX = { email: 254, website: 200, message: 4000 } as const
/** People never see this field. Something that fills in every field does. */
export const TRAP_FIELD = 'extra_notes'

export interface SupportMessage { email: string; website: string; message: string }
export type SupportErrors = Partial<Record<keyof SupportMessage, string>>

// Goes into a mail header, so only plain addresses: no spaces, commas, quotes or brackets.
const ADDRESS = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i
const text = (value: unknown): string => (typeof value === 'string' ? value : '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim()

export function checkSupport(input: { [K in keyof SupportMessage]?: unknown } | null | undefined): { value: SupportMessage; errors: SupportErrors | null } {
  const value = { email: text(input?.email), website: text(input?.website).replace(/\s+/g, ' '), message: text(input?.message) }
  const errors: SupportErrors = {}
  if (!value.email) errors.email = 'Enter your email, so we can answer.'
  else if (value.email.length > SUPPORT_MAX.email || !ADDRESS.test(value.email)) errors.email = 'Enter an email like you@example.com.'
  if (value.website.length > SUPPORT_MAX.website) errors.website = 'That address is too long.'
  if (!value.message) errors.message = 'Write your question here.'
  else if (value.message.length > SUPPORT_MAX.message) errors.message = `Keep it under ${SUPPORT_MAX.message.toLocaleString('en-US')} characters.`
  return { value, errors: Object.keys(errors).length ? errors : null }
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** What support gets. Answering it goes to the visitor. */
export function supportEmail({ email, website, message }: SupportMessage) {
  const facts = [`From: ${email}`, ...(website ? [`Website: ${website}`] : [])]
  const note = 'Sent with the form on the pricing page. Nobody checked that this address is theirs.'
  return {
    to: SUPPORT_EMAIL,
    replyTo: email,
    subject: `Question from ${email}`,
    text: [facts.join('\n'), message, note].join('\n\n'),
    html: `<div style="font-family:sans-serif;font-size:15px;line-height:1.6;color:#374151"><p>${facts.map(escape).join('<br>')}</p><p style="white-space:pre-wrap">${escape(message)}</p><p style="font-size:13px;color:#6b7280">${note}</p></div>`,
  }
}
