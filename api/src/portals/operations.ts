// operations.ts — pure functions only
// must not import #mongo, #config, or store state
import type { Portal, PortalConfig } from '#types/portal/index.ts'
import { type SessionStateAuthenticated, assertAccountRole } from '@data-fair/lib-express'

export type SyncCredentials = { cookie?: string, authorization?: string }

// the caller's credentials, forwarded by the syncs that act as the caller (data-fair, events)
export const syncHeaders = (req: { headers: SyncCredentials }): SyncCredentials => ({ cookie: req.headers.cookie, authorization: req.headers.authorization })

// the same test as lib-express (assertRouteCheckedScope): a parsed scopes list or a raw scope claim
const isScopeRestricted = (session: SessionStateAuthenticated) => !!session.scopes || session.user.scope !== undefined

/**
 * How the publication site of a portal is synced to data-fair: a cookie session forwards its cookie
 * to data-fair's public url (data-fair subscribes the user itself); a bearer session (the cookie
 * would not be the credential lib-express read) or a scope-restricted one (an agent's token, refused
 * by data-fair on that route) goes through the secret key.
 */
// TODO: unify on the secret-key path once every supported data-fair has it
export const syncPath = (session: SessionStateAuthenticated, headers: SyncCredentials): 'cookie' | 'secret' =>
  (headers.authorization || isScopeRestricted(session)) ? 'secret' : 'cookie'

/**
 * The first of the portal ids a page or reuse of `owner` may not be attached to: a portal not
 * found, or owned by another account. A portal only shows the pages and reuses of its owner
 * (type and id: the department may differ, see contributorDepartments), and attaching a
 * standard page detaches the one of the same type: across owners, that would detach the page
 * of another account.
 */
export const foreignPortalId = (
  owner: { type: string, id: string },
  portalIds: string[],
  portals: Pick<Portal, '_id' | 'owner'>[]
): string | undefined => portalIds.find(portalId => {
  const portal = portals.find(p => p._id === portalId)
  return !portal || portal.owner.type !== owner.type || portal.owner.id !== owner.id
})

/**
 * The status portals answers for a failed sync call: the downstream 4xx that tell the caller
 * something about its request (400, 403, 404, 409...) pass through; a 401 (portals' own credential
 * to the service was refused), a 5xx and a network error (no status) are a bad gateway.
 */
export const syncErrorStatus = (downstreamStatus?: number): number => {
  if (!downstreamStatus || downstreamStatus === 401 || downstreamStatus >= 500) return 502
  return downstreamStatus
}

/** the caller of a sync must be admin of the portal owner (also asserted by getPortalAsAdmin) */
export const assertCanSyncPortal = (session: SessionStateAuthenticated, portal: Pick<Portal, 'owner'>): void => {
  assertAccountRole(session, portal.owner, 'admin')
}

/**
 * The events subscriptions data-fair returns when the secret-key path creates a publication site,
 * to post with the caller's own credential: its bearer (read first by lib-express) or its cookie.
 */
export const subscriptionRequests = (
  response: { created: boolean, subscriptions?: unknown[] },
  reqOrigin: string,
  headers: SyncCredentials
): { url: string, body: unknown, headers: Record<string, string> }[] => {
  if (!response.created || !response.subscriptions?.length) return []
  const credential: Record<string, string> = headers.authorization
    ? { authorization: headers.authorization }
    : headers.cookie ? { cookie: headers.cookie } : {}
  return response.subscriptions.map(body => ({ url: `${reqOrigin}/events/api/v1/subscriptions`, body, headers: { ...credential } }))
}

type MenuItem = PortalConfig['menu']['children'][number]
type PageRef = { _id?: string, slug?: string }

/** A published page as a menu entry targets it */
export type MenuPage = { _id: string, type: 'generic' | 'news' | 'event', slug: string, group?: { _id: string } }

/** Where a page sits in a menu: the submenu holding it (top level otherwise), its label, hidden or not */
export type MenuPlacement = { submenu?: string, title?: string, hidden: boolean, header?: boolean, groupPages?: boolean }

// a reference with an id targets that page only, an older one its type and slug
const refTargets = (ref: PageRef | undefined, refType: string, page: MenuPage) =>
  !!ref && (ref._id ? ref._id === page._id : refType === page.type && ref.slug === page.slug)

export const findPageInMenu = (items: MenuItem[], page: MenuPage, submenu?: string, hiddenSubmenu = false): MenuPlacement[] => {
  const placements: MenuPlacement[] = []
  for (const item of items) {
    const hidden = hiddenSubmenu || !!item.hidden
    if ((item.type === 'submenu' || item.type === 'group-pages') && refTargets(item.headerPage, 'generic', page)) {
      placements.push({ submenu: item.title, hidden, header: true })
    }
    if (item.type === 'submenu') {
      placements.push(...findPageInMenu(item.children ?? [], page, item.title, hidden))
    } else if ((item.type === 'generic' || item.type === 'news' || item.type === 'event') && refTargets(item.pageRef, item.type, page)) {
      placements.push({ submenu, title: item.title, hidden })
    } else if (item.type === 'group-pages' && page.group && item.group?._id === page.group._id) {
      placements.push({ submenu: item.title, hidden, groupPages: true })
    }
  }
  return placements
}

/** The page as its menu entries target it, from its published config; undefined for the pages without a slug */
export const menuPageOf = (page: { _id: string, type: string, config: { genericMetadata?: { slug: string, group?: { _id: string } }, newsMetadata?: { slug: string }, eventMetadata?: { slug: string } } }): MenuPage | undefined => {
  const metadata = page.type === 'generic' ? page.config.genericMetadata : page.type === 'news' ? page.config.newsMetadata : page.type === 'event' ? page.config.eventMetadata : undefined
  if (!metadata?.slug) return
  const group = page.type === 'generic' ? page.config.genericMetadata?.group : undefined
  return {
    _id: page._id,
    type: page.type as MenuPage['type'],
    slug: metadata.slug,
    group: group && { _id: group._id }
  }
}
