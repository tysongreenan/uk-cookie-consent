/**
 * Reads the JSON a policy form sends, with limits on how much it may hold.
 *
 * The limits are checked before schema validation: validation walks every entry
 * of a list, even one that is over its `.max()`.
 */

// The largest honest request is a 400 KB logo (about 534,000 characters as a data URL) plus a full cookie list.
export const MAX_POLICY_BODY_BYTES = 1_000_000
export const MAX_POLICY_LIST_ITEMS = 200

type PolicyBody = { ok: true; body: unknown } | { ok: false; status: number; error: string; field?: string }

export async function readPolicyBody(request: Request): Promise<PolicyBody> {
  let text: string
  let body: unknown
  try {
    text = await request.text()
    if (Buffer.byteLength(text) > MAX_POLICY_BODY_BYTES) {
      return { ok: false, status: 413, error: 'That is too much information to send at once. Try a smaller logo or shorter entries.' }
    }
    body = JSON.parse(text)
  } catch {
    return { ok: false, status: 400, error: 'Invalid JSON body' }
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, status: 400, error: 'Invalid JSON body' }
  }

  for (const [field, value] of Object.entries(body)) {
    if (Array.isArray(value) && value.length > MAX_POLICY_LIST_ITEMS) {
      return { ok: false, status: 400, field, error: `One of your lists is too long. Each list can have up to ${MAX_POLICY_LIST_ITEMS} entries.` }
    }
  }

  return { ok: true, body }
}
