import type { UpgradeScript } from '@data-fair/lib-node/upgrade-scripts.js'

type Obj = Record<string, any>
type PageKey = { type: string, slug: string }
type Resolve = (key: PageKey) => string | undefined

const isObj = (value: unknown): value is Obj => !!value && typeof value === 'object' && !Array.isArray(value)

const pageTypes = ['generic', 'news', 'event']

const pageSlug = (page: Obj, config: unknown) => {
  if (!isObj(config)) return
  if (page.type === 'generic') return config.genericMetadata?.slug
  if (page.type === 'news') return config.newsMetadata?.slug
  if (page.type === 'event') return config.eventMetadata?.slug
}

/** Fill `_id` of every page reference (link items, menu entries, header pages) that has none; returns the unresolved ones */
export const fillPageRefIds = (node: unknown, resolve: Resolve, unresolved: PageKey[] = []) => {
  let changed = false
  const walk = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(walk)
    if (!isObj(value)) return
    for (const key of ['pageRef', 'headerPage']) {
      const ref = value[key]
      if (!isObj(ref) || ref._id || typeof ref.slug !== 'string') continue
      // a header page is always a free page, a pageRef takes the type of its link
      const type = key === 'headerPage' ? 'generic' : value.type
      if (!pageTypes.includes(type)) continue
      const id = resolve({ type, slug: ref.slug })
      if (id) {
        ref._id = id
        changed = true
      } else unresolved.push({ type, slug: ref.slug })
    }
    Object.values(value).forEach(walk)
  }
  walk(node)
  return changed
}

// the breadcrumb of the group's pages keeps linking to the root page, now through the submenu;
// the header page is shown first in the submenu: the entry is moved, not copied, and left alone when it holds settings a header page has not
export const rootPagesAsHeaderPages = (config: unknown, rootPages: Map<string, string>) => {
  if (!isObj(config) || !Array.isArray(config.menu?.children)) return false
  let changed = false
  for (const submenu of config.menu.children) {
    if (submenu?.type !== 'submenu' || submenu.headerPage || !Array.isArray(submenu.children)) continue
    const generics = submenu.children.filter((child: Obj) => child?.type === 'generic' && isObj(child.pageRef))
    const groupIds = new Set(generics.map((child: Obj) => child.pageRef.group?._id).filter((id: unknown) => typeof id === 'string' && rootPages.has(id)))
    for (const groupId of groupIds) {
      const rootSlug = rootPages.get(groupId as string)
      const root = generics.find((child: Obj) => child.pageRef.slug === rootSlug)
      if (!root || (root.title && root.title !== root.pageRef.title) || root.icon || root.target || root.hidden) continue
      submenu.headerPage = root.pageRef
      submenu.children = submenu.children.filter((child: Obj) => child !== root)
      changed = true
      break
    }
  }
  return changed
}

export const pageKey = (owner: Obj, type: string, slug: string) => `${owner.type}:${owner.id}:${type}:${slug}`

/** The page id behind each (owner, type, slug): published slugs first, a draft slug only where no page is published under it */
export const pageIdsIndex = (pages: Obj[]) => {
  const index = new Map<string, string>()
  for (const field of ['config', 'draftConfig']) {
    for (const page of pages) {
      const slug = pageSlug(page, page[field])
      const key = slug && pageKey(page.owner, page.type, slug)
      if (key && !index.has(key)) index.set(key, page._id)
    }
  }
  return index
}

export default {
  description: 'Reference pages by id in portal and page configs, and turn group root pages listed in a submenu into its header page',
  async exec (db, debug) {
    const pages = await db.collection<Obj & { _id: string }>('pages').find({ type: { $in: pageTypes } }, { projection: { type: 1, owner: 1, config: 1, draftConfig: 1 } }).toArray()
    const pageIds = pageIdsIndex(pages)
    const rootPagesByOwner = new Map<string, Map<string, string>>()
    for await (const group of db.collection<Obj & { _id: string }>('groups').find({ rootPage: { $type: 'string' } }, { projection: { owner: 1, rootPage: 1 } })) {
      const ownerKey = `${group.owner.type}:${group.owner.id}`
      if (!rootPagesByOwner.has(ownerKey)) rootPagesByOwner.set(ownerKey, new Map())
      rootPagesByOwner.get(ownerKey)!.set(group._id, group.rootPage)
    }

    for (const collection of ['portals', 'pages']) {
      let count = 0
      const unresolved: PageKey[] = []
      for await (const doc of db.collection(collection).find({}, { projection: { owner: 1, config: 1, draftConfig: 1 } })) {
        const resolve: Resolve = ({ type, slug }) => pageIds.get(pageKey(doc.owner, type, slug))
        const rootPages = rootPagesByOwner.get(`${doc.owner.type}:${doc.owner.id}`)
        const $set: Record<string, unknown> = {}
        for (const field of ['config', 'draftConfig'] as const) {
          let changed = collection === 'portals' && !!rootPages && rootPagesAsHeaderPages(doc[field], rootPages)
          if (fillPageRefIds(doc[field], resolve, unresolved)) changed = true
          if (changed) $set[field] = doc[field]
        }
        if (!Object.keys($set).length) continue
        await db.collection(collection).updateOne({ _id: doc._id }, { $set })
        count++
      }
      debug(`page references by id in ${count} ${collection}`)
      for (const ref of new Set(unresolved.map(ref => `${ref.type} ${ref.slug}`))) debug(`unresolved page reference in ${collection}: ${ref}`)
    }
  }
} as UpgradeScript
