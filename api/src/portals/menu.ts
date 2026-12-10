import type { Page } from '#types/page/index.ts'
import { type SessionStateAuthenticated, getAccountRole } from '@data-fair/lib-express'
import mongo from '#mongo'
import { findPageInMenu, menuPageOf } from './operations.ts'

// the portals where the page is visible: published, or requested on a staging portal
const pagePortalIds = async (page: Pick<Page, 'portals' | 'requestedPortals'>) => {
  const staging = page.requestedPortals.length
    ? await mongo.portals.find({ _id: { $in: page.requestedPortals }, staging: true }, { projection: { _id: 1 } }).toArray()
    : []
  return [...new Set([...page.portals, ...staging.map(p => p._id)])]
}

/** Where the page sits in the menu of each portal it is visible on, for the portals the caller can edit */
export const getPageMenus = async (session: SessionStateAuthenticated, page: Page) => {
  const menuPage = menuPageOf(page)
  if (!menuPage) return { results: [] }
  const portals = await mongo.portals.find(
    { _id: { $in: await pagePortalIds(page) } },
    { projection: { _id: 1, title: 1, owner: 1, 'config.menu': 1 } }
  ).toArray()
  return {
    results: portals.filter(portal => getAccountRole(session, portal.owner) === 'admin').map(portal => ({
      _id: portal._id,
      title: portal.title,
      placements: findPageInMenu(portal.config.menu.children, menuPage)
    }))
  }
}
