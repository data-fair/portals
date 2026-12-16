import type { RequestPortal } from '~~/server/middleware/1.get-portal'
import { expandGroupPagesMenus, resolvePageRefs } from '../../../../app/utils/page-refs'

export default defineEventHandler(async (event) => {
  const portal: RequestPortal = event.context.portal
  const pages = await getPortalPages(portal)
  expandGroupPagesMenus(portal.config.menu.children, pages)
  resolvePageRefs(portal.config, pages)
  return portal
})
