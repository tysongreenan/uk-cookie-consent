/** Used by scripts/pricing-demo.mjs: the real monthly report for one made-up account, on a given day. */
import { createClient } from '@supabase/supabase-js'
import { reportsDue, sendMonthReport } from '../lib/monthly-report'

async function main() {
  const [id, at] = process.argv.slice(-2)
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
  if (!url.startsWith('http://localhost:') || !process.env.RESEND_BASE_URL?.startsWith('http://localhost:')) throw new Error('Only for the demo.')
  const supabase = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY || '')
  const account = (await reportsDue(supabase, new Date(at))).find((row) => row.id === id)
  if (account) await sendMonthReport(supabase, account, new Date(at))
}
main().catch((error) => {
  console.error(error)
  process.exit(1)
})
