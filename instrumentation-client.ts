import * as Sentry from '@sentry/nextjs'
import { reportOptions } from '@/lib/error-report-options'

// The only browser setup: a sentry.client.config.ts would start a second one with its own options.
// No session replay: it records the page itself, which the options below can't clean.
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

  ...reportOptions,

  tracesSampleRate: process.env.NODE_ENV === 'development' ? 1.0 : 0.1,

  enableLogs: true,
})

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart
