import { Check, Minus } from 'lucide-react'
import { PLAN_SETTINGS } from '@/lib/plan-settings'
import { CARD_PLANS, COMPARE_ROWS } from '@/lib/plan-copy'

/** Everything side by side. Four short columns, so it fits a phone without scrolling sideways. */
export function CompareTable() {
  return (
    <table className="w-full table-fixed border-collapse text-left text-xs sm:text-sm">
      <caption className="sr-only">What each plan includes</caption>
      <colgroup>
        <col className="w-[28%]" />
        {CARD_PLANS.map((plan) => <col key={plan} className="w-[18%]" />)}
      </colgroup>
      <thead>
        <tr className="border-b border-foreground">
          <td />
          {CARD_PLANS.map((plan) => (
            <th key={plan} scope="col" className="px-0.5 py-3 align-bottom font-medium sm:px-3">{PLAN_SETTINGS[plan].name}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {COMPARE_ROWS.map((row) => (
          <tr key={row.label} className="border-b border-border">
            <th scope="row" className="py-3 pr-2 align-top font-normal text-muted-foreground">{row.label}</th>
            {CARD_PLANS.map((plan) => {
              const cell = row.cells[plan]
              return (
                <td key={plan} className="px-0.5 py-3 align-top tabular-nums [overflow-wrap:break-word] sm:px-3">
                  {cell === true ? <Check className="h-4 w-4 text-primary" role="img" aria-label="Yes" /> : null}
                  {cell === false ? <Minus className="h-4 w-4 text-muted-foreground" role="img" aria-label="No" /> : null}
                  {typeof cell === 'string' ? cell : null}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
