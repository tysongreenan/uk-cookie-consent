import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// React 19 sends any page over 12.8 kB after its loading skeleton, even when
// nothing on it waits. A loading file above prebuilt pages therefore flashes the
// skeleton at visitors and leaves the real content in a hidden block. Only add
// one next to a page that waits on the server or renders only in the browser.
const ALLOWED = [
  'dashboard/builder/loading.tsx',
  'dashboard/data-requests/[id]/loading.tsx',
  'dashboard/privacy-policy/[id]/loading.tsx',
  'dashboard/privacy-policy/new/loading.tsx',
]

describe('loading skeletons', () => {
  it('are never placed above prebuilt pages', () => {
    const files = readdirSync(__dirname, { recursive: true })
      .map(String)
      .filter((file) => /(^|\/)loading\.(tsx|jsx|ts|js)$/.test(file))
      .sort()
    expect(files).toEqual(ALLOWED)
  })
})
