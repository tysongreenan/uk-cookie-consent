const PAGE = '/auth/reset-password'
const KEY = 'reset-link'

// Runs first in <head>, before any tracker. A reset link's address holds the code and the email, and every tracker reads the
// address, so this keeps them on the page instead, and in this tab's own storage so a refresh still works.
export const HIDE_RESET_LINK = `
  if (location.pathname === '${PAGE}' && location.search) {
    window.__resetLink = location.search;
    history.replaceState(null, '', '${PAGE}');
    try { sessionStorage.setItem('${KEY}', window.__resetLink) } catch (e) {}
  }
`

declare global {
  interface Window {
    __resetLink?: string
  }
}

export function readResetLink() {
  let link = window.__resetLink || ''
  try {
    link = link || sessionStorage.getItem(KEY) || ''
  } catch {}
  const params = new URLSearchParams(link)
  return { token: params.get('token') || '', email: params.get('email') || '' }
}

export function forgetResetLink() {
  // Empty, not gone: this page load still counts as one opened from a link (posthog-provider.tsx).
  window.__resetLink = ''
  try {
    sessionStorage.removeItem(KEY)
  } catch {}
}
