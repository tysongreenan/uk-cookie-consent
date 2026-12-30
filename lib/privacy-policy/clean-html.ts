import sanitizeHtml from 'sanitize-html'

/**
 * The HTML a hosted policy may contain: what our generator makes, plus the
 * plain formatting people paste into the policy editor. Everything else is
 * dropped. Runs when a policy is saved and again when it is shown, so policies
 * saved before this existed are covered too.
 */

/** Lowercase words, joined by dashes: `faq`, `data-retention`. */
const ANCHOR = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

const LENGTH = '\\d{1,4}(?:\\.\\d+)?(?:px|pt|em|rem|cm|mm|in|%)?'
// Spacing and text size stay small, so nothing can grow over the rest of the page.
const SMALL = '(?:1?\\d{1,2}(?:\\.\\d+)?(?:px|pt|mm)|\\d{1,2}(?:\\.\\d+)?%|\\d(?:\\.\\d+)?(?:em|rem|cm|in)?)'
const length = new RegExp(`^${LENGTH}$`)
const small = new RegExp(`^${SMALL}$`)
const spacing = new RegExp(`^(?:${SMALL}|auto)(?:\\s+(?:${SMALL}|auto)){0,3}$`)
const color = /^(?:#[0-9a-f]{3,8}|[a-z]{3,30}|rgba?\([\d\s.,%/]{1,40}\))$/i
const border = new RegExp(
  `^(?:none|0|\\d{1,2}(?:\\.\\d+)?(?:px|pt)\\s+(?:solid|dashed|dotted|double)(?:\\s+(?:#[0-9a-f]{3,8}|[a-z]{3,30}|rgba?\\([\\d\\s.,%/]{1,40}\\)))?)$`,
  'i'
)

const STYLES = {
  color: [color],
  'background-color': [color],
  'text-align': [/^(?:left|right|center|justify|start|end)$/],
  'text-decoration': [/^(?:none|underline|line-through)$/],
  'vertical-align': [/^(?:top|middle|bottom|baseline|sub|super)$/],
  'font-weight': [/^(?:normal|bold|[1-9]00)$/],
  'font-style': [/^(?:normal|italic)$/],
  'font-size': [small, /^(?:x{0,2}-)?(?:small|large)$/, /^(?:medium|smaller|larger)$/],
  'font-family': [/^[\w\s"',-]{1,200}$/],
  'line-height': [/^normal$/, small, /^[1-3]\d{2}%$/],
  'list-style-type': [/^[a-z-]{3,30}$/],
  'border-collapse': [/^(?:collapse|separate)$/],
  width: [/^auto$/, length],
  height: [/^auto$/, length],
  'max-width': [length],
  'max-height': [length],
  'text-indent': [new RegExp(`^-?${SMALL}$`)],
  padding: [spacing],
  'padding-top': [spacing],
  'padding-right': [spacing],
  'padding-bottom': [spacing],
  'padding-left': [spacing],
  margin: [spacing],
  'margin-top': [spacing],
  'margin-right': [spacing],
  'margin-bottom': [spacing],
  'margin-left': [spacing],
  border: [border],
  'border-top': [border],
  'border-right': [border],
  'border-bottom': [border],
  'border-left': [border],
}

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'p', 'div', 'section', 'article', 'address', 'center',
    'figure', 'figcaption', 'span', 'br', 'hr', 'blockquote', 'pre', 'code',
    'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'del', 'ins', 'mark', 'small', 'font', 'sub', 'sup',
    'ul', 'ol', 'li', 'dl', 'dt', 'dd',
    'table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
    'a', 'img',
  ],
  allowedAttributes: {
    '*': ['style', 'lang', 'dir', 'align'],
    font: ['color', 'size', 'face'],
    a: ['href', 'target', 'rel', 'title'],
    img: ['src', 'alt', 'width', 'height'],
    ol: ['start', 'type'],
    th: ['colspan', 'rowspan', 'scope'],
    td: ['colspan', 'rowspan'],
    // Section anchors, such as #data-retention. Checked against ANCHOR.
    h1: ['id'], h2: ['id'], h3: ['id'], h4: ['id'], h5: ['id'], h6: ['id'],
  },
  // Only the classes our own stylesheet knows. Any other class could pick up
  // one of the site's layout utilities.
  allowedClasses: { p: ['policy-subheading'], table: ['cookie-table'] },
  allowedStyles: { '*': STYLES },
  allowedSchemes: ['https', 'http', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['https', 'http', 'data'] },
  allowedSchemesAppliedToAttributes: ['href', 'src'],
  disallowedTagsMode: 'discard',
  nestingLimit: 100,
  transformTags: {
    '*': (tagName, attribs) => {
      const { id, ...rest } = attribs
      const next: sanitizeHtml.Attributes = id && ANCHOR.test(id) ? attribs : rest
      if (tagName === 'a' && next.target) {
        return { tagName, attribs: { ...next, target: '_blank', rel: 'noopener noreferrer' } }
      }
      return { tagName, attribs: next }
    },
  },
}

export function cleanPolicyHtml(html: unknown): string {
  return typeof html === 'string' ? sanitizeHtml(html, OPTIONS) : ''
}

/** JSON for a `<script type="application/ld+json">`: the text can't end the script tag. */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}
