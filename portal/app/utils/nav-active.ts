// Pure navigation-matching helpers, kept free of Nuxt/Vue runtime deps so they
// can be unit-tested directly (see tests/features/portal-rendering/nav-active-tab.unit.spec.ts).
// Relative imports (not the #api alias) so the root tsconfig that type-checks the
// unit test resolves them — that config has no #api alias.
import type { MenuItem } from '../../../api/types/portal/index.ts'
import type { SimpleLinkItem } from '../../../api/types/common-links/index.ts'

type StandardSubtype = NonNullable<Extract<SimpleLinkItem, { type: 'standard' }>['subtype']>

/** The path of each standard page */
const standardPagePaths: Record<StandardSubtype, string> = {
  home: '/',
  contact: '/contact',
  accessibility: '/accessibility',
  'terms-of-service': '/terms-of-service',
  'legal-notice': '/legal-notice',
  'privacy-policy': '/privacy-policy',
  'cookie-policy': '/cookie-policy',
  datasets: '/datasets',
  applications: '/applications',
  reuses: '/reuses',
  'event-catalog': '/event',
  'news-catalog': '/news',
  sitemap: '/sitemap',
  'catalog-api-doc': '/catalog-api-doc'
}

/** Resolve a link or menu item to its corresponding URL path */
export const resolveMenuLink = (link: SimpleLinkItem | MenuItem): string | undefined => {
  switch (link.type) {
    case 'standard': return link.subtype && standardPagePaths[link.subtype]
    case 'event': return link.pageRef ? `/event/${link.pageRef.slug}` : undefined
    case 'news': return link.pageRef ? `/news/${link.pageRef.slug}` : undefined
    case 'generic': return link.pageRef ? `/pages${link.pageRef.group ? `-${link.pageRef.group.slug}` : ''}/${link.pageRef.slug}` : undefined
    case 'external': return link.href
    default: return undefined
  }
}

/** Check if a menu item (or any of its children) matches the current route path, or lists the pages of the current page's group */
export const isMenuItemActive = (item: MenuItem, currentPath: string, groupId?: string): boolean => {
  if (item.type === 'external') return false

  // The header page or any child of the submenu matches the route
  if (item.type === 'submenu') {
    if (groupId && (item as SubmenuItem).group?._id === groupId) return true
    if (item.headerPage && headerPagePath(item.headerPage) === currentPath) return true
    return !!item.children?.some(child => isMenuItemActive(child, currentPath, groupId))
  }

  // Resolve the link to compare with the current route
  const resolvedLink = resolveMenuLink(item)
  if (!resolvedLink) return false

  // Exact match or child route (e.g. /datasets matches /datasets/datasetid)
  return currentPath === resolvedLink || currentPath.startsWith(resolvedLink + '/')
}

/** Whether a submenu has something to open: an empty one is shown as configured, as a plain label */
export const hasVisibleEntries = (item: MenuItem) =>
  item.type === 'submenu' && (!!item.headerPage || !!item.children?.some(child => !child.hidden))

/**
 * Index of the nav item to highlight for the current route.
 *
 * The breadcrumb knows a page's real group (fetched from the server); the tab bar
 * only sees URLs. A group's sub-page (`/pages-<group>/<slug>`) matches no tab, so
 * Vuetify's mandatory selection used to fall back to the first tab. Passing the
 * group's root-page path lets the tab that points at it light up instead.
 *
 * Two passes so a sub-page that is itself listed in the menu wins over its parent:
 *  1. a direct URL match (the page itself),
 *  2. otherwise the tab listing the pages of the current page's group ("pages of a group" entry),
 *  3. otherwise the tab pointing at the current page's group root page.
 */
export const findActiveMenuIndex = (
  navigation: MenuItem[],
  currentPath: string,
  groupRootPath?: string,
  groupId?: string
): number | undefined => {
  // only the entries shown in the bar have a tab to light up
  for (const [i, item] of navigation.entries()) {
    if (!item.hidden && isMenuItemActive(item, currentPath)) return i
  }
  if (groupId) {
    for (const [i, item] of navigation.entries()) {
      if (!item.hidden && isMenuItemActive(item, currentPath, groupId)) return i
    }
  }
  if (groupRootPath) {
    for (const [i, item] of navigation.entries()) {
      if (!item.hidden && isMenuItemActive(item, groupRootPath)) return i
    }
  }
  return undefined
}

// a "pages of a group" entry expanded by the portal server (page-refs.ts expandGroupPagesMenus) keeps its group
type SubmenuItem = Extract<MenuItem, { type: 'submenu' }> & { group?: { _id: string } }
type PageRef = { _id?: string, slug: string, group?: { slug?: string } }

export const headerPagePath = (headerPage: PageRef) => resolveMenuLink({ type: 'generic', pageRef: headerPage } as MenuItem)

/** Where the current page sits: its id (published pages), its canonical path and its group */
export type MenuTarget = { pageId?: string, path: string, groupId?: string }

// a reference that carries the page id is compared by id only: its stored slug may be stale
const refMatches = (ref: PageRef | undefined, path: string | undefined, target: MenuTarget) => {
  if (!ref) return false
  if (ref._id && target.pageId) return ref._id === target.pageId
  return path === target.path
}

const findGroupTrail = (items: MenuItem[], groupId: string, ancestors: SubmenuItem[]): SubmenuItem[] | undefined => {
  for (const item of items) {
    if (item.type !== 'submenu') continue
    if ((item as SubmenuItem).group?._id === groupId) return [...ancestors, item]
    const trail = findGroupTrail(item.children ?? [], groupId, [...ancestors, item])
    if (trail) return trail
  }
}

const findExplicitTrail = (items: MenuItem[], target: MenuTarget, ancestors: SubmenuItem[]): MenuItem[] | undefined => {
  for (const item of items) {
    if (item.type === 'submenu') {
      if (item.headerPage && refMatches(item.headerPage, headerPagePath(item.headerPage), target)) return [...ancestors, item]
      const trail = findExplicitTrail(item.children ?? [], target, [...ancestors, item])
      if (trail) return trail
    } else if (item.type === 'generic' || item.type === 'news' || item.type === 'event') {
      if (refMatches(item.pageRef, resolveMenuLink(item), target)) return [...ancestors, item]
    } else if (item.type === 'standard' && resolveMenuLink(item) === target.path) {
      return [...ancestors, item]
    }
  }
}

// hidden entries count: they keep the page's place in the tree; a page of a group listed by a "pages of a group" entry
// sits under it even beyond its max count, after the explicit entries
export const findMenuTrail = (items: MenuItem[], target: MenuTarget): MenuItem[] | undefined => {
  const trail = findExplicitTrail(items, target, [])
  if (trail || !target.groupId) return trail
  const groupTrail = findGroupTrail(items, target.groupId, [])
  const slug = target.path.split('/').pop() ?? ''
  return groupTrail && [...groupTrail, { type: 'generic', pageRef: { _id: target.pageId, slug, title: '' } }]
}

/** The breadcrumb items between home and the current page: the submenus that have a header page, linked to it */
export const menuTrailBreadcrumbs = (trail: MenuItem[]) => trail.slice(0, -1).flatMap(item => {
  const submenu = item as SubmenuItem
  const to = submenu.headerPage && headerPagePath(submenu.headerPage)
  return to ? [{ title: submenu.title, to }] : []
})

/** The breadcrumb items down to a page found by its path in the menu (the root page of a group), itself included */
export const menuPathBreadcrumbs = (items: MenuItem[], path: string) => {
  const trail = findMenuTrail(items, { path })
  if (!trail) return
  const last = trail[trail.length - 1] as MenuItem & { title?: string, pageRef?: PageRef }
  const title = last.type === 'submenu' ? last.title : (last.title || (last.pageRef as { title?: string } | undefined)?.title)
  return [...menuTrailBreadcrumbs(trail), { title: title ?? '', to: path }]
}

type PageGroup = { title?: string, slug?: string, rootPage?: string }

/** The path of a group's root page: the one the menu links to, as the root page may belong to its own group */
export const groupRootPath = (items: MenuItem[], group?: PageGroup) => {
  if (!group?.rootPage) return
  const path = `/pages/${group.rootPage}`
  return [path, `/pages-${group.slug}/${group.rootPage}`].find(path => findMenuTrail(items, { path })) ?? path
}

/** The parents of a content page outside of the menu: the place of its group's root page in the menu, else its group if it has a root page */
export const groupBreadcrumbs = (items: MenuItem[], group?: PageGroup, pageSlug?: string) => {
  const rootPath = groupRootPath(items, group)
  // the root page is not its own parent
  if (!rootPath || group?.rootPage === pageSlug) return []
  return menuPathBreadcrumbs(items, rootPath) ?? (group?.title ? [{ title: group.title, to: rootPath }] : [])
}
