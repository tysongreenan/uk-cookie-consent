import * as Sentry from '@sentry/nextjs'
import { cleanConsole } from './lib/log-safe'

export async function register() {
  cleanConsole()

  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./sentry.server.config')
  }

  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('./sentry.edge.config')
  }
}

export const onRequestError = Sentry.captureRequestError
