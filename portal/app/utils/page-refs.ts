// kept free of Nuxt runtime deps: the portal server applies it, unit tests import it

/** What a portal knows of each page published on it, loaded in one query (server/utils/portal-pages.ts) */
export type PortalPageEntry = {
  _id: string
  type: 'generic' | 'news' | 'event'
  slug: string
  title: string
  group?: { _id: string, slug: string, title: string }
  groupRootPage?: string
  date?: string
}

type PageRef = { _id?: string, slug?: string, title?: string, group?: { _id: string, slug: string, title: string } }

// the keys holding a page reference: link items and the header page of a submenu
const pageRefKeys = ['pageRef', 'headerPage']

export const pageEntryPath = (entry: Pick<PortalPageEntry, 'type' | 'slug' | 'group'>) => {
  if (entry.type === 'news') return `/news/${entry.slug}`
  if (entry.type === 'event') return `/event/${entry.slug}`
  return `/pages${entry.group ? `-${entry.group.slug}` : ''}/${entry.slug}`
}

const resolveRef = (ref: PageRef, entry: PortalPageEntry) => {
  ref.slug = entry.slug
  ref.title = entry.title
  if (entry.group) ref.group = { _id: entry.group._id, slug: entry.group.slug, title: entry.group.title }
  else if (entry.type === 'generic') delete ref.group
}

// a reference to a page not published on the portal keeps its stored copy
export const resolvePageRefs = (node: unknown, pages: Map<string, PortalPageEntry>) => {
  if (Array.isArray(node)) {
    for (const item of node) resolvePageRefs(item, pages)
    return
  }
  if (!node || typeof node !== 'object') return
  for (const [key, value] of Object.entries(node)) {
    if (!value || typeof value !== 'object') continue
    if (pageRefKeys.includes(key) && !Array.isArray(value)) {
      const entry = (value as PageRef)._id ? pages.get((value as PageRef)._id!) : undefined
      if (entry) resolveRef(value as PageRef, entry)
    } else {
      resolvePageRefs(value, pages)
    }
  }
}

type GroupPagesEntry = { type: 'group-pages', title: string, group: { _id: string }, sort?: 'title' | 'date', max?: number, [key: string]: unknown }

/** The pages of a group among the portal's pages, sorted by title or most recent first, capped */
export const groupPages = (pages: Map<string, PortalPageEntry>, groupId: string, sort: 'title' | 'date' = 'title', max?: number) => {
  const list = [...pages.values()].filter(page => page.type === 'generic' && page.group?._id === groupId)
  if (sort === 'date') list.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  else list.sort((a, b) => a.title.localeCompare(b.title))
  return max ? list.slice(0, max) : list
}

// without any page, the entry links to its header page or is left out: an empty submenu would lead nowhere
export const expandGroupPagesMenus = (items: Record<string, unknown>[], pages: Map<string, PortalPageEntry>) => {
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i]!
    if (item.type === 'submenu') expandGroupPagesMenus((item.children as Record<string, unknown>[] | undefined) ?? [], pages)
    if (item.type !== 'group-pages') continue
    const { type: _type, group, sort, max, headerPage, ...rest } = item as GroupPagesEntry
    const children = groupPages(pages, group._id, sort, max).map(page => ({
      type: 'generic',
      pageRef: { _id: page._id, slug: page.slug, title: page.title, ...(page.group ? { group: page.group } : {}) }
    }))
    // the group marker gives its breadcrumb to a page of the group beyond `max` (findMenuTrail)
    if (children.length) items[i] = { ...rest, ...(headerPage ? { headerPage } : {}), type: 'submenu', group: { _id: group._id }, children }
    else if (headerPage) items[i] = { ...rest, type: 'generic', pageRef: headerPage }
    else items.splice(i, 1)
  }
}

const missingRef = (ref: unknown, pages: Map<string, PortalPageEntry>) => {
  const _id = (ref as PageRef | undefined)?._id
  return !!_id && !pages.has(_id)
}

// a page deleted or unpublished leaves no dead entry; a reference without id keeps its stored copy
export const dropMissingMenuPages = (items: Record<string, unknown>[], pages: Map<string, PortalPageEntry>) => {
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i]!
    if (item.type === 'generic' || item.type === 'news' || item.type === 'event') {
      if (missingRef(item.pageRef, pages)) items.splice(i, 1)
      continue
    }
    if (item.type !== 'submenu' && item.type !== 'group-pages') continue
    let dropped = false
    if (missingRef(item.headerPage, pages)) {
      delete item.headerPage
      dropped = true
    }
    if (item.type !== 'submenu') continue
    const children = (item.children as Record<string, unknown>[] | undefined) ?? []
    const count = children.length
    dropMissingMenuPages(children, pages)
    if ((dropped || children.length < count) && !children.length && !item.headerPage) items.splice(i, 1)
  }
}
