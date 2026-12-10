import type { RequestPortal } from '~~/server/middleware/1.get-portal'
import { dropMissingMenuPages, expandGroupPagesMenus, resolvePageRefs } from '../../../../app/utils/page-refs'

export default defineEventHandler(async (event) => {
  const portal: RequestPortal = event.context.portal
  const pages = await getPortalPages(portal)
  dropMissingMenuPages(portal.config.menu.children, pages)
  expandGroupPagesMenus(portal.config.menu.children, pages)
  resolvePageRefs(portal.config, pages)
  return portal
})
