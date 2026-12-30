type Row = Record<string, any>

/**
 * A tiny in-memory stand-in for the supabase-js client, for route tests.
 * Supports only the filters our routes use. Tables are plain arrays, so a test
 * can read what a route left behind.
 */
export function fakeSupabase(
  tables: Record<string, Row[]>,
  rpcs: Record<string, (args: Row) => unknown> = {}
) {
  const from = (table: string) => {
    const rows = (tables[table] ??= [])
    const filters: Array<(row: Row) => boolean> = []
    let action: 'select' | 'insert' | 'update' | 'delete' = 'select'
    let payload: Row = {}

    const run = (): Row[] => {
      if (action === 'insert') {
        const row = { ...payload }
        rows.push(row)
        return [row]
      }
      const matches = rows.filter((row) => filters.every((filter) => filter(row)))
      if (action === 'update') matches.forEach((row) => Object.assign(row, payload))
      if (action === 'delete') tables[table] = rows.filter((row) => !matches.includes(row))
      return matches
    }

    const query: any = {
      select: () => query,
      order: () => query,
      limit: () => query,
      insert: (row: Row) => ((action = 'insert'), (payload = row), query),
      update: (row: Row) => ((action = 'update'), (payload = row), query),
      delete: () => ((action = 'delete'), query),
      eq: (column: string, value: unknown) => (filters.push((row) => row[column] === value), query),
      match: (wanted: Row) => (filters.push((row) => Object.entries(wanted).every(([k, v]) => row[k] === v)), query),
      // Only .not(column, 'is', value).
      not: (column: string, _op: string, value: unknown) => (filters.push((row) => (row[column] ?? null) !== value), query),
      upsert: (row: Row, { onConflict }: { onConflict: string }) => {
        const old = rows.find((r) => r[onConflict] === row[onConflict])
        if (old) Object.assign(old, row)
        else rows.push({ ...row })
        return query
      },
      is: (column: string, value: unknown) => (filters.push((row) => (row[column] ?? null) === value), query),
      in: (column: string, values: unknown[]) => (filters.push((row) => values.includes(row[column])), query),
      gte: (column: string, value: any) => (filters.push((row) => row[column] >= value), query),
      // One page holds everything a test puts in; later pages are empty.
      range: (first: number) => (first > 0 && filters.push(() => false), query),
      single: async () => {
        const found = run()
        return found.length === 1
          ? { data: { ...found[0] }, error: null }
          : { data: null, error: { code: 'PGRST116', message: 'not exactly one row' } }
      },
      maybeSingle: async () => {
        const [found] = run()
        return { data: found ? { ...found } : null, error: null }
      },
      then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve({ data: run(), error: null }).then(resolve, reject),
    }
    return query
  }

  const rpc = (name: string, args: Row) => {
    let empty = false
    const call: any = {
      order: () => call,
      range: (first: number) => ((empty = first > 0), call),
      then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve().then(() => {
          if (!rpcs[name]) throw new Error(`Unexpected rpc: ${name}`)
          return { data: empty ? [] : rpcs[name](args), error: null }
        }).then(resolve, reject),
    }
    return call
  }

  return { from, rpc }
}
