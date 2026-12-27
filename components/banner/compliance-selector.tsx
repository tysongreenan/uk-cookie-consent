'use client'

import { Check, Shield, Globe, Building, Info, Fingerprint } from 'lucide-react'
import { ComplianceFramework } from '@/types'
import { cn } from '@/lib/utils'

interface ComplianceSelectorProps {
  selectedFramework: ComplianceFramework
  onFrameworkChange: (framework: ComplianceFramework) => void
}

// Same cards as the public builder's FrameworkPicker: one accent, no per-region tints.
const FRAMEWORK_META: Record<ComplianceFramework, { Icon: typeof Shield; label: string; region: string }> = {
  pipeda: { Icon: Building, label: 'PIPEDA', region: 'Canada' },
  gdpr: { Icon: Shield, label: 'GDPR', region: 'European Union' },
  ccpa: { Icon: Globe, label: 'CCPA', region: 'California, USA' },
  tcf: { Icon: Fingerprint, label: 'TCF', region: 'IAB TCF v2.2' },
  custom: { Icon: Info, label: 'CUSTOM', region: 'Custom Requirements' },
}

const FRAMEWORKS: ComplianceFramework[] = ['pipeda', 'gdpr', 'ccpa', 'tcf', 'custom']

export function ComplianceSelector({ selectedFramework, onFrameworkChange }: ComplianceSelectorProps) {
  return (
    <div role="group" aria-label="Compliance framework" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {FRAMEWORKS.map((framework) => {
        const { Icon, label, region } = FRAMEWORK_META[framework]
        const isSelected = selectedFramework === framework
        return (
          <button
            key={framework}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onFrameworkChange(framework)}
            className={cn(
              'relative flex flex-col items-center rounded-lg border bg-card p-4 text-center shadow-sm',
              'transition-[border-color,background-color,box-shadow,transform] duration-150 motion-reduce:transition-none',
              'hover:shadow-md active:scale-[0.97] motion-reduce:active:scale-100',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background',
              isSelected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40',
            )}
          >
            <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="mb-1 text-sm font-medium text-foreground">{label}</span>
            <span className="text-xs text-muted-foreground">{region}</span>
            {isSelected && (
              <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Check className="h-3 w-3" aria-hidden="true" />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
