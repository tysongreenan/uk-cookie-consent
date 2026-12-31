import { cleanText } from './error-report-options'

// Server log lines say what happened and to which account id, not who the person is.
// Call sites should print ids. This covers what they can't see coming: an error object or a
// database message that carries an address inside it. It runs on every server console call
// (see instrumentation.ts). It can't recognise a person's name in a sentence, so never print one.

const REMOVED = '[removed]'
// Whole fields that are about a person, or a copy of what was sent.
const PRIVATE_FIELD =
  /pass(word|wd)|secret|token|authorization|cookie|signature|api[-_.]?key|e-?mail|^(payload|header|headers|body|raw|request|config|phone|ip|name|(first|last|full|display)_?name|customer_details|billing_details)$/i
const ADDRESSES = [
  /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
  /(?<![\w:])(?:(?:[a-f0-9]{1,4}:){7}[a-f0-9]{1,4}|(?:[a-f0-9]{1,4}:){1,6}:(?:[a-f0-9]{1,4}(?::[a-f0-9]{1,4}){0,5})?)(?![\w:])/gi,
]

// The longest piece of text looked at. Cut before anything else, so a huge one can't hold up a request.
const LONGEST = 10_000
const NOT_JSON = ' is not valid JSON'

// A body that would not parse is quoted back in part, which can be the start of an address or a password.
// Found by position: a pattern for this gets much slower as the text gets longer.
function withoutQuotedBody(value: string): string {
  const end = value.lastIndexOf(NOT_JSON)
  const start = value.indexOf('"')
  return end < 0 || start < 0 || start > end ? value : value.slice(0, start) + REMOVED + value.slice(end)
}

const text = (value: string) =>
  ADDRESSES.reduce((out, address) => out.replace(address, REMOVED), cleanText(withoutQuotedBody(value.slice(0, LONGEST))))

export function cleanForLog(value: unknown, seen: unknown[] = []): unknown {
  if (typeof value === 'string') return text(value)
  if (!value || typeof value !== 'object' || value instanceof Date) return value
  if (seen.includes(value)) return '[circular]'
  if (seen.length > 4) return '[deeper]'
  if (ArrayBuffer.isView(value)) return '[bytes]'
  const path = [...seen, value]
  if (Array.isArray(value)) return value.map((item) => cleanForLog(item, path))

  const fields: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value)) {
    fields[key] = PRIVATE_FIELD.test(key) && item != null ? REMOVED : cleanForLog(item, path)
  }
  if (!(value instanceof Error)) return fields
  // An error's own name, message and stack are not in Object.entries.
  const { name: _field, ...extra } = fields
  const stack = text(value.stack || `${value.name}: ${value.message}`)
  const { cause } = value as Error & { cause?: unknown }
  if (cause !== undefined) extra.cause = cleanForLog(cause, path)
  return Object.keys(extra).length ? { stack, ...extra } : stack
}

const METHODS = ['log', 'info', 'warn', 'error', 'debug'] as const

export function cleanConsole(target: Pick<Console, (typeof METHODS)[number]> = console): void {
  const marked = target as { cleaned?: boolean }
  if (marked.cleaned) return
  marked.cleaned = true
  for (const method of METHODS) {
    const print = target[method].bind(target)
    target[method] = (...args: unknown[]) => {
      let safe: unknown[]
      try {
        safe = args.map((arg) => cleanForLog(arg))
      } catch {
        safe = ['[a log line that could not be cleaned was left out]']
      }
      print(...safe)
    }
  }
}
