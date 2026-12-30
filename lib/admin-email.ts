/** Email to the people who run the service (ADMIN_EMAILS), for the scheduled checks. Never for customers. */
import { sendEmail } from '@/lib/email'

const SEND_TIMEOUT_MS = 6000

/** Emails every admin; true if at least one got it. Blank lines in `text` start new paragraphs. */
export async function notifyAdmins(subject: string, text: string): Promise<boolean> {
  const to = (process.env.ADMIN_EMAILS || '').split(',').map((e) => e.trim()).filter(Boolean)
  const html = text.split('\n\n').map((p) => `<p>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>`).join('')
  const sent = await Promise.all(to.map((addr) => Promise.race([
    sendEmail({ to: addr, subject, text, html }).catch(() => false),
    new Promise<boolean>((r) => setTimeout(() => r(false), SEND_TIMEOUT_MS)),
  ])))
  return sent.some(Boolean)
}
