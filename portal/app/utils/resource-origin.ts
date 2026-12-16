export type ResourceOrigin = { path: string, title: string }

const resourcePathRegexp = /^\/(datasets|applications)\/([^/]+)(\/[^/]*)?$/

/** The resource a path belongs to (`/applications/<ref>` for its full view too), undefined for other pages */
export const resourceOf = (path: string) => {
  const match = path.split(/[?#]/)[0]!.match(resourcePathRegexp)
  return match ? `/${match[1]}/${match[2]}` : undefined
}

/** The origin of a new history entry at `to`, reached from the entry at `from` (its origin and the title of its page) */
export const nextOrigin = (to: string, from: string, fromOrigin: ResourceOrigin | null, fromTitle: string | undefined): ResourceOrigin | null => {
  const resource = resourceOf(to)
  if (!resource) return null
  const fromResource = resourceOf(from)
  if (fromResource) return fromResource === resource ? fromOrigin : null
  // home starts every breadcrumb: no need to point back to it
  if (from.split(/[?#]/)[0] === '/' || !fromTitle) return null
  return { path: from, title: fromTitle }
}

const contentPageRegexp = /^\/(pages|pages-[\w-]+|news|event)\/([\w-]+)$/

/** The content page at a path (free page, news or event), undefined for any other path */
export const contentPageOf = (path: unknown) => {
  const match = typeof path === 'string' ? path.match(contentPageRegexp) : null
  if (!match) return
  const type = match[1] === 'news' || match[1] === 'event' ? match[1] : 'generic'
  return { type, slug: match[2]!, path: match[0] }
}

/** The content page a link to a full view carries: the current one, or the one the current application was opened from */
export const parentPageOf = (path: string, origin?: ResourceOrigin) =>
  contentPageOf(path) ?? (path.startsWith('/applications/') ? contentPageOf(origin?.path.split(/[?#]/)[0]) : undefined)
