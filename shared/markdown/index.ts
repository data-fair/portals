import sanitizeHtml from 'sanitize-html'
import { marked } from 'marked'
import { getSanitizeOpts } from '@data-fair/lib-utils/sanitize-html.js'
import { markedVuetify } from '@data-fair/lib-utils/marked-vuetify.js'
import { linkRel } from './link-rel.ts'

const baseOpts = getSanitizeOpts(sanitizeHtml.defaults)
const sanitizeOpts: sanitizeHtml.IOptions = {
  ...baseOpts,
  allowedAttributes: {
    ...baseOpts.allowedAttributes,
    a: [...((baseOpts.allowedAttributes && baseOpts.allowedAttributes.a) || []), 'rel'],
    pre: [...((baseOpts.allowedAttributes && baseOpts.allowedAttributes.pre) || []), 'tabindex'],
    th: [...((baseOpts.allowedAttributes && baseOpts.allowedAttributes.th) || []), 'scope']
  },
  transformTags: {
    // a code block that overflows must scroll with the keyboard (RGAA 7.3)
    pre: (tagName, attribs) => ({ tagName, attribs: { ...attribs, tabindex: '0' } }),
    // markdown only writes header cells in the header row (RGAA 5.6)
    th: (tagName, attribs) => ({ tagName, attribs: { ...attribs, scope: 'col' } }),
    // rel is always ours: nofollow toward private pages, noopener on new tabs
    a: (tagName, attribs) => {
      const rel = linkRel(attribs.href, attribs.target === '_blank')
      const cleaned = { ...attribs }
      delete cleaned.rel
      return { tagName, attribs: rel ? { ...cleaned, rel } : cleaned }
    }
  }
}

marked.use(markedVuetify)

export const renderMarkdown = (markdown: string) => sanitizeHtml(marked.parse(markdown) as string, sanitizeOpts)
