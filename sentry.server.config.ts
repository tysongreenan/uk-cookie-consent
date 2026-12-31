import * as Sentry from '@sentry/nextjs'

Sentry.init({
  dsn: process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN,

  sendDefaultPii: false,

  tracesSampleRate: process.env.NODE_ENV === 'development' ? 1.0 : 0.1,

  includeLocalVariables: true,

  enableLogs: true,

  // The SDK copies what people post. Questions to support, names, emails and passwords stay out of it. The first option is the one Next.js apps get by default.
  integrations: [Sentry.httpIntegration({ disableIncomingRequestSpans: true, ignoreIncomingRequestBody: (url) => /\/api\/(support|auth)\b/.test(url) })],
})
