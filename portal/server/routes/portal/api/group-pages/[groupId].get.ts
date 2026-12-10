import type { Page } from '#api/types/page'
import type { RequestPortal } from '~~/server/middleware/1.get-portal'
import { portalMongo } from '~~/server/plugins/mongo'
import { groupPages, pageEntryPath } from '../../../../../app/utils/page-refs'

// the pages of a group published on the portal, for the « pages of a group » element
export default defineEventHandler(async (event) => {
  const portal: RequestPortal = event.context.portal
  const query = getQuery(event)
  const max = query.max ? Number(query.max) : undefined
  const entries = groupPages(await getPortalPages(portal), getRouterParam(event, 'groupId') as string, query.sort === 'date' ? 'date' : 'title', max && max > 0 ? max : undefined)
  const details = await portalMongo.pages.find<Pick<Page, '_id' | 'config'>>(
    { _id: { $in: entries.map(e => e._id) } },
    { projection: { _id: 1, 'config.description': 1, 'config.thumbnail': 1 } }
  ).toArray()
  const byId = new Map(details.map(p => [p._id, p.config]))
  return entries.map(entry => ({
    _id: entry._id,
    title: entry.title,
    slug: entry.slug,
    path: pageEntryPath(entry),
    date: entry.date,
    description: byId.get(entry._id)?.description,
    thumbnail: byId.get(entry._id)?.thumbnail
  }))
})
