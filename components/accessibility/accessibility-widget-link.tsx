import Link from 'next/link'

/** One-line pointer from a platform setup page to the accessibility widget page. */
export function AccessibilityWidgetLink({ platform }: { platform: string }) {
  return (
    <p className="mx-auto mt-8 max-w-3xl text-center text-[15px] text-muted-foreground">
      Want an accessibility menu on your {platform} site too?{' '}
      <Link href="/features/accessibility-widget" className="font-medium text-primary underline-offset-4 hover:underline">
        See the free accessibility widget
      </Link>
      . It loads from the same script.
    </p>
  )
}
