/**
 * Who every email to a customer is from: our name, mailing address and site. Canada's
 * anti-spam law asks for it. The address is only ever in BUSINESS_ADDRESS, never in the code.
 */
let warned = false

export function footerLines(): string[] {
  const address = process.env.BUSINESS_ADDRESS?.trim()
  if (!address && !warned) {
    warned = true
    console.warn('[EMAIL] BUSINESS_ADDRESS is not set: emails go out without our mailing address')
  }
  return [...(address ? [`Cookie Banner, ${address}`] : []), 'www.cookie-banner.ca']
}

export const footerHtml = (): string =>
  footerLines().map((line) => line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')).join('<br>')
