import type { Page } from '#types/page/index.ts'
import { type SessionStateAuthenticated, getAccountRole } from '@data-fair/lib-express'
import mongo from '#mongo'
import { type MenuPage, findPageInMenu, menuPageOf } from './operations.ts'

// the portals where the page is visible: published, or requested on a staging portal
const pagePortalIds = async (page: Pick<Page, 'portals' | 'requestedPortals'>) => {
  const staging = page.requestedPortals.length
    ? await mongo.portals.find({ _id: { $in: page.requestedPortals }, staging: true }, { projection: { _id: 1 } }).toArray()
    : []
  return [...new Set([...page.portals, ...staging.map(p => p._id)])]
}

/** Where the page sits in the menu of each portal it is visible on, or that still links to it, for the portals the caller can edit */
export const getPageMenus = async (session: SessionStateAuthenticated, page: Page) => {
  const menuPage = menuPageOf(page)
  if (!menuPage) return { results: [] }
  const visibleIds = await pagePortalIds(page)
  const portals = await mongo.portals.find(
    { $or: [{ _id: { $in: visibleIds } }, { 'owner.type': page.owner.type, 'owner.id': page.owner.id }] },
    { projection: { _id: 1, title: 1, owner: 1, 'config.menu': 1 } }
  ).toArray()
  const rootPage = await groupRootPage(page, menuPage)
  return {
    results: portals.filter(portal => getAccountRole(session, portal.owner) === 'admin').flatMap(portal => {
      const placements = findPageInMenu(portal.config.menu.children, menuPage)
      if (!visibleIds.includes(portal._id)) {
        // a "pages of a group" entry only lists the published pages
        const links = placements.filter(placement => !placement.groupPages)
        return links.length ? [{ _id: portal._id, title: portal.title, published: false, placements: links }] : []
      }
      // a page outside of the menu takes its breadcrumb from its group's root page
      const rootPlacements = !placements.length && rootPage ? findPageInMenu(portal.config.menu.children, rootPage) : []
      return [{
        _id: portal._id,
        title: portal.title,
        published: true,
        placements,
        ...(rootPlacements.length ? { rootPage: { title: rootPage!.title, placements: rootPlacements } } : {})
      }]
    })
  }
}

const groupRootPage = async (page: Page, menuPage: MenuPage) => {
  if (!menuPage.group) return
  const group = await mongo.groups.findOne({ _id: menuPage.group._id }, { projection: { rootPage: 1 } })
  if (!group?.rootPage || group.rootPage === menuPage.slug) return
  const root = await mongo.pages.findOne(
    { type: 'generic', 'owner.type': page.owner.type, 'owner.id': page.owner.id, 'config.genericMetadata.slug': group.rootPage },
    { projection: { _id: 1, type: 1, 'config.title': 1, 'config.genericMetadata': 1 } }
  )
  const rootMenuPage = root && menuPageOf(root as Page)
  return rootMenuPage && { ...rootMenuPage, title: root.config.title }
}
