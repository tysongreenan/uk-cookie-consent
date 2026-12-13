import { ReactNode } from 'react'

/** Section opener: sentence-case Inter Tight heading with a short lede. Centered by default. */
export function SectionHead({
  title,
  lede,
  align = 'center',
  className = '',
}: {
  title: ReactNode
  lede?: ReactNode
  align?: 'center' | 'left'
  className?: string
}) {
  const centered = align === 'center'
  return (
    <div className={`mb-10 lg:mb-14 ${centered ? 'mx-auto max-w-3xl text-center' : 'max-w-2xl'} ${className}`}>
      <h2 className="text-balance text-4xl font-semibold leading-[1.06] tracking-[-0.025em] text-foreground sm:text-5xl">
        {title}
      </h2>
      {lede ? (
        <p className={`mt-4 text-pretty text-lg leading-relaxed text-muted-foreground ${centered ? 'mx-auto max-w-[56ch]' : 'max-w-[56ch]'}`}>
          {lede}
        </p>
      ) : null}
    </div>
  )
}
