import type { Page } from '#api/types/page'
import type { RequestPortal } from '~~/server/middleware/1.get-portal'
import type { PortalPageEntry } from '../../app/utils/page-refs'
import { portalMongo } from '~~/server/plugins/mongo'

// short enough for a renamed page to show its new path quickly, the old one redirects meanwhile
const ttl = 10_000
const cache = new Map<string, { expires: number, pages: Promise<Map<string, PortalPageEntry>> }>()

const loadPortalPages = async (portal: RequestPortal) => {
  const pages = await portalMongo.pages.find<Pick<Page, '_id' | 'type' | 'config' | 'createdAt'>>({
    'owner.type': portal.owner.type,
    'owner.id': portal.owner.id,
    [portal.staging ? 'requestedPortals' : 'portals']: portal._id,
    type: { $in: ['generic', 'news', 'event'] }
  }, {
    projection: {
      _id: 1,
      type: 1,
      createdAt: 1,
      'config.title': 1,
      'config.genericMetadata': 1,
      'config.newsMetadata.slug': 1,
      'config.newsMetadata.date': 1,
      'config.eventMetadata.slug': 1,
      'config.eventMetadata.startDate': 1
    }
  }).toArray()
  const entries = new Map<string, PortalPageEntry>()
  for (const page of pages) {
    const config = page.config
    const metadata = config.genericMetadata ?? config.newsMetadata ?? config.eventMetadata
    if (!metadata?.slug) continue
    const group = config.genericMetadata?.group
    entries.set(page._id, {
      _id: page._id,
      type: page.type as PortalPageEntry['type'],
      slug: metadata.slug,
      title: config.title,
      group: group ? { _id: group._id, slug: group.slug, title: group.title } : undefined,
      groupRootPage: group?.rootPage,
      date: config.newsMetadata?.date ?? config.eventMetadata?.startDate ?? page.createdAt
    })
  }
  return entries
}

/** The pages published on the portal, by id: one query per portal, cached a few seconds */
export const getPortalPages = (portal: RequestPortal) => {
  const key = `${portal._id}:${portal.staging ? 'staging' : 'published'}`
  const now = Date.now()
  const cached = cache.get(key)
  if (cached && cached.expires > now) return cached.pages
  const pages = loadPortalPages(portal)
  cache.set(key, { expires: now + ttl, pages })
  pages.catch(() => cache.delete(key))
  return pages
}
