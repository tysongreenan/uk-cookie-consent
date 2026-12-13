import type { HTMLAttributes } from 'react'

/** Small sentence-case pill. Replaces the mono uppercase Badge in marketing pages. */
export function Pill({
  variant = 'outline',
  className = '',
  ...props
}: HTMLAttributes<HTMLSpanElement> & { variant?: 'outline' | 'primary' }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        variant === 'primary'
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border text-muted-foreground'
      } ${className}`}
      {...props}
    />
  )
}
