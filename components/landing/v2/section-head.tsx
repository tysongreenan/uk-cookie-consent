import { ReactNode } from 'react'

/** Section opener: serif statement on the left, a short lede on the right. */
export function SectionHead({
  title,
  lede,
  className = '',
}: {
  title: ReactNode
  lede?: ReactNode
  className?: string
}) {
  return (
    <div className={`mb-10 flex flex-col gap-6 border-t border-foreground pt-6 lg:mb-14 lg:flex-row lg:items-start lg:justify-between lg:gap-10 ${className}`}>
      <h2 className="max-w-[18ch] font-heading text-4xl font-[515] leading-[1.06] tracking-[-0.01em] text-foreground sm:text-5xl">
        {title}
      </h2>
      {lede ? (
        <p className="max-w-[400px] text-lg leading-relaxed text-muted-foreground lg:pt-2">{lede}</p>
      ) : null}
    </div>
  )
}
