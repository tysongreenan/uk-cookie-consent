import type { ErrorEvent, Event, Log, spanToJSON } from '@sentry/nextjs'

type SpanJSON = ReturnType<typeof spanToJSON>

// What an error report may hold: where the code broke, on which route, and what led up to it.
// Not what people typed, who they are, or anything that opens an account.
// Every Sentry setup (server and edge; there is none in the browser) uses `reportOptions`; error-report-options.test.ts checks that.

const REMOVED = '[removed]'
const LONGEST = 10_000

const PRIVATE_KEY =
  /pass(word|wd)|secret|token|authorization|cookie|credential|signature|api[-_.]?key|jwt|e-?mail|query_string|[.]query$|[.]fragment$|request[.]body|response[.]body|user_agent[.]original|client[._]?(ip|address)|peer[.](ip|address)|forwarded|real[-_]ip/i

const PRIVATE_TEXT: [RegExp, string][] = [
  // Everything after the ? of an address.
  [/\?[^\s"'<>?]*=[^\s"'<>]*/g, `?${REMOVED}`],
  // The code in an invitation's address.
  [/(\/(?:invite|invitations)\/)(?!\[|:|accept\b)[^/\s"'?#]+/g, `$1${REMOVED}`],
  // The row in a Postgres message.
  [/(failing row contains) \([\s\S]*/gi, `$1 ${REMOVED}`],
  [/(key \([^)]*\)=)\([^)]*\)/gi, `$1${REMOVED}`],
  [/[^\s"'<>()=,;:/\\]{1,64}(?:@|%40)[^\s"'<>()=,;:/\\&]{1,255}\.[a-z0-9-]{2,}/gi, REMOVED],
  // password: "x", "token":"x", authorization: Bearer x
  [
    /((?:pass(?:word|wd)|secret|token|authorization|cookie|api[-_]?key)["']?\s*[:=]\s*)(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|(?:bearer |basic )?[^\s,;}]+)/gi,
    `$1${REMOVED}`,
  ],
  [/\b(bearer|basic) [\w.~+/=-]{8,}/gi, `$1 ${REMOVED}`],
  [/\beyJ[\w-]+(?:\.[\w-]*)+/g, REMOVED],
  [/\b(?:sk|rk|pk|whsec|re|cb)_(?=[a-z_-]*[A-Z0-9])[\w-]{12,}/g, REMOVED],
  // Reset codes and key hashes. Sentry's own ids are 16 and 32 characters.
  [/\b[a-f0-9]{40,}\b/gi, REMOVED],
]

export function cleanText(text: string): string {
  return PRIVATE_TEXT.reduce((out, [pattern, replacement]) => out.replace(pattern, replacement), text.slice(0, LONGEST))
}

function clean<T>(value: T, depth = 0): T {
  if (typeof value === 'string') return cleanText(value) as T
  if (!value || typeof value !== 'object') return value
  if (depth > 8) return REMOVED as T
  if (Array.isArray(value)) return value.map((item) => clean(item, depth + 1)) as T
  const out: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value)) {
    if (key === 'sentry.release') out[key] = item
    else out[cleanText(key)] = PRIVATE_KEY.test(key) && item != null ? REMOVED : clean(item, depth + 1)
  }
  return out as T
}

function cleanEvent<T extends Event>(event: T): T {
  const { request, user } = event
  return {
    ...event,
    message: clean(event.message),
    logentry: clean(event.logentry),
    transaction: clean(event.transaction),
    tags: clean(event.tags),
    extra: clean(event.extra),
    contexts: clean(event.contexts),
    spans: event.spans?.map((span) => clean(span)),
    // Printed lines can hold anything, such as a name. Calls and clicks stay.
    breadcrumbs: event.breadcrumbs?.filter((crumb) => crumb.category !== 'console').map((crumb) => clean(crumb)),
    user: user?.id ? { id: user.id } : undefined,
    request: request && { method: request.method, url: clean(request.url)?.split('?')[0] },
    exception: event.exception && {
      ...event.exception,
      values: event.exception.values?.map((thrown) => ({
        ...thrown,
        value: clean(thrown.value),
        mechanism: clean(thrown.mechanism),
        stacktrace: thrown.stacktrace && {
          ...thrown.stacktrace,
          frames: thrown.stacktrace.frames?.map(({ vars: _values, ...frame }) => ({
            ...frame,
            // In a browser this can be the page's address.
            filename: clean(frame.filename),
            abs_path: clean(frame.abs_path),
          })),
        },
      })),
    },
  }
}

export const reportOptions = {
  // Metrics have no scrubber here either, and nothing of ours sends any.
  enableMetrics: false,
  // A session record skips every beforeSend below and can carry the account's email and address.
  // It is only sent when a release is known, as it is on Vercel and GitHub.
  integrations: <T extends { name: string }>(defaults: T[]): T[] => defaults.filter((i) => i.name !== 'ProcessSession'),
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    databaseQueryData: false,
    stackFrameVariables: false,
  },
  includeLocalVariables: false,
  beforeSend: (event: ErrorEvent) => cleanEvent(event),
  beforeSendTransaction: <T extends Event>(event: T) => cleanEvent(event),
  beforeSendSpan: (span: SpanJSON) => clean(span),
  beforeSendLog: (log: Log) => clean(log),
}
