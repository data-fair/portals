import type { Page } from '#api/types/page'
import type { RequestPortal } from '~~/server/middleware/1.get-portal'
import { portalMongo } from '~~/server/plugins/mongo'
import { resolvePageRefs } from '../../../../../../../app/utils/page-refs'

export default defineEventHandler(async (event) => {
  const portal: RequestPortal = event.context.portal
  const type = getRouterParam(event, 'type') as string
  const slug = getRouterParam(event, 'slug') as string

  const mongoQuery: Record<string, unknown> = {
    type,
    'owner.type': portal.owner.type,
    'owner.id': portal.owner.id,
    [portal.staging ? 'requestedPortals' : 'portals']: portal._id
  }
  const hasSlug = ['event', 'news', 'generic'].includes(type)
  const projection = { projection: { _id: 1, config: 1 } }

  // Standard types do not have a slug
  let page = await portalMongo.pages.findOne<Pick<Page, '_id' | 'config'>>(hasSlug ? { ...mongoQuery, [`config.${type}Metadata.slug`]: slug } : mongoQuery, projection)
  // a former slug: the page component redirects to the current path
  if (!page && hasSlug) page = await portalMongo.pages.findOne<Pick<Page, '_id' | 'config'>>({ ...mongoQuery, previousSlugs: slug }, { ...projection, sort: { updatedAt: -1 } })

  if (!page) throw createError({ status: 404, message: 'Page not found' })
  resolvePageRefs(page.config.elements, await getPortalPages(portal))
  return { _id: page._id, ...page.config }
})
