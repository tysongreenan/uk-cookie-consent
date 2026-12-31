import * as Sentry from '@sentry/nextjs'
import { reportOptions } from '@/lib/error-report-options'

Sentry.init({
  dsn: process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN,

  ...reportOptions,

  tracesSampleRate: process.env.NODE_ENV === 'development' ? 1.0 : 0.1,

  enableLogs: true,

  // Reading the body is a setting of its own. The first option is the one Next.js apps get by default.
  integrations: [Sentry.httpIntegration({ disableIncomingRequestSpans: true, maxIncomingRequestBodySize: 'none' })],
})
