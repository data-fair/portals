import type { Page } from '#types/page/index.ts'
import { randomUUID } from 'node:crypto'
import equal from 'fast-deep-equal'
import { Router } from 'express'
import mongo from '#mongo'
import findUtils from '../utils/find.ts'
import * as postReqBody from '#doc/pages/post-req-body/index.ts'
import * as patchReqBody from '#doc/pages/patch-req-body/index.ts'
import { httpError, reqSessionAuthenticated, assertAccountRole, assertAdminMode, reqSiteUrl } from '@data-fair/lib-express/index.js'
import { getPageMenus } from '../portals/menu.ts'
import { createPage, validatePageDraft, cancelPageDraft, getPageAsContrib, patchPage, deletePage, generateUniqueSlug, duplicatePageElements, initCatalogPageElements, sendPageEvent } from './service.ts'
import { pageFacets } from './aggregations.ts'
import { assertNbPagesLimit } from '../limits/service.ts'
import { requireOperationScope } from '../scopes.ts'
import { backOfficeLinks } from '../portals/service.ts'
import { assertPreviewConfigured, previewTarget, pseudoSessionCookie, inspect, consumePreview } from './preview.ts'

const router = Router()
export default router

/** a change waits in the draft: publishing puts it live with everything else of the draft (as the page editor compares) */
const hasPendingDraft = (page: { config?: unknown, draftConfig?: unknown }) => !!page.draftConfig && !equal(page.draftConfig, page.config)

router.get('', requireOperationScope('listPages'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const params = req.query as Record<string, string>
  // the pages of the account: the role that reads one of them by its id (getPageAsContrib). The reference
  // pages of every account (templates to duplicate, a creation step) stay for the admins.
  assertAccountRole(session, session.account, params.isReference === 'true' ? 'admin' : ['admin', 'contrib'])

  const sort = params.q ? { _score: { $meta: 'textScore' } } : findUtils.sort(params.sort || 'createdAt:-1')
  const { skip, size } = findUtils.pagination(params)
  // hasDraft is computed from the two configurations: read them to compare, sent only if selected
  const selected = params.select?.split(',').map(s => s.trim()).filter(Boolean)
  const withHasDraft = !selected || selected.includes('hasDraft')
  const project = findUtils.project(selected && withHasDraft ? [...selected.filter(f => f !== 'hasDraft'), 'config', 'draftConfig'].join(',') : params.select)
  const filters = findUtils.query(params, { portal: 'portals', requestedPortal: 'requestedPortals', type: 'type', groupId: 'config.genericMetadata.group._id' })

  // If groupId is not specified, exclude documents that have one
  if (params.groupId === 'default') filters['config.genericMetadata.group._id'] = { $exists: false }

  // If isReference=true, we get all references pages, without owner filter
  const query = params.isReference === 'true' ? { isReference: true } : findUtils.filterPermissions(params, session)
  const queryWithFilters = Object.assign({ ...filters }, query)

  // Filter by owner (if showAll)
  const showAll = params.showAll === 'true'
  if (showAll && params.owners) {
    queryWithFilters.$or = params.owners.split(',').map(owner => {
      const [type, id, department] = owner.split(':')
      if (!type || !id) throw httpError(400, 'Invalid owner format')
      const filter: any = { 'owner.type': type, 'owner.id': id }
      if (department) filter['owner.department'] = department
      return filter
    })
  }

  const [count, results, facets] = await Promise.all([
    mongo.pages.countDocuments(queryWithFilters),
    size ? mongo.pages.find(queryWithFilters).project(project).skip(skip).limit(size).sort(sort).toArray() : [],
    mongo.pages.aggregate(pageFacets(query, showAll, filters)).toArray()
  ])

  const siteUrl = reqSiteUrl(req)
  const listed = (page: any) => {
    if (!withHasDraft) return page
    const { config, draftConfig, ...rest } = page
    return { ...rest, ...(!selected || selected.includes('config') ? { config } : {}), ...(!selected || selected.includes('draftConfig') ? { draftConfig } : {}), hasDraft: hasPendingDraft(page) }
  }
  res.json({ results: results.map(page => ({ ...listed(page), ...backOfficeLinks(siteUrl, 'pages', page as Page) })), count, facets: facets[0] })
})

router.post('', requireOperationScope('createPage'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)

  // Auto-generate slug if not provided, before validation
  if (['event', 'news', 'generic'].includes(req.body.type)) {
    const metadataKey = req.body.type + 'Metadata'
    const metadata = req.body.config?.[metadataKey] || {}

    if (!metadata.slug) { // Generate unique slug from title if not provided
      const owner = req.body.owner ?? session.account
      metadata.slug = await generateUniqueSlug(
        req.body.config?.title || '',
        req.body.type as 'event' | 'news' | 'generic',
        owner
      )
      req.body.config = { ...req.body.config, [metadataKey]: metadata }
    }
  }

  const body = postReqBody.returnValid(req.body, { name: 'body' })
  const config = { ...body.config }
  const pageId = randomUUID()
  const owner = body.owner ?? session.account
  // before the duplication, a refused creation must not leave copied images behind
  assertAccountRole(session, owner, 'admin')
  await assertNbPagesLimit(owner)

  // Handle page duplication if sourcePageId is provided
  if (body.sourcePageId) {
    config.elements = await duplicatePageElements(session, body.sourcePageId, pageId, owner)
  }

  // Insert default catalog element for catalog page types if no elements provided
  if (!config.elements || config.elements.length === 0) {
    const defaultElements = initCatalogPageElements(body.type)
    if (defaultElements) config.elements = defaultElements
  }

  const page: Page = {
    _id: pageId,
    title: body.title || body.config.title,
    type: body.type,
    owner,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    config,
    draftConfig: config,
    portals: body.portals || [],
    requestedPortals: []
  }

  const creationDetails = await createPage(page, body.sourcePageId)
  sendPageEvent(page, 'create', session, creationDetails)

  res.status(201).json(page)
})

router.get('/:id', requireOperationScope('getPage'), async (req, res, next) => {
  const page = await getPageAsContrib(reqSessionAuthenticated(req), req.params.id)
  res.send({ ...page, hasDraft: hasPendingDraft(page), ...backOfficeLinks(reqSiteUrl(req), 'pages', page) })
})

router.patch('/:id', requireOperationScope('updatePage'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const page = await getPageAsContrib(session, req.params.id)
  const body = patchReqBody.returnValid(req.body, { name: 'body' })
  if (body.isReference !== undefined) assertAdminMode(session)
  if (body.portals) assertAccountRole(session, page.owner, 'admin')
  const updatedPage = await patchPage(page, body, session)

  res.send({ ...updatedPage, body })
})

router.delete('/:id', requireOperationScope('deletePage'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const page = await mongo.pages.findOne({ _id: req.params.id })
  if (!page) throw httpError(404, `page "${req.params.id}" not found`)
  assertAccountRole(session, page.owner, 'admin')
  await deletePage(page)
  sendPageEvent(page, 'delete', session)
  res.status(204).send()
})

// where the page sits in the menus of the portals it is published on that the caller can edit
router.get('/:id/menus', requireOperationScope('getPageMenus'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const page = await getPageAsContrib(session, req.params.id)
  res.send(await getPageMenus(session, page))
})

router.post('/:id/draft', requireOperationScope('publishPageDraft'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const page = await getPageAsContrib(session, req.params.id)
  await validatePageDraft(page, session)
  res.status(204).send()
})

router.delete('/:id/draft', requireOperationScope('cancelPageDraft'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const page = await getPageAsContrib(session, req.params.id)
  await cancelPageDraft(page, session)
  res.status(204).send()
})

const booleanQuery = (value: unknown, name: string, defaultValue: boolean) => {
  if (value === undefined) return defaultValue
  if (value === 'true' || value === 'false') return value === 'true'
  throw httpError(400, `query parameter "${name}" must be true or false`)
}

// renders the page as the caller and returns a screenshot with a report of the render (the preview_portal_page agent tool)
router.get('/:id/preview', requireOperationScope('previewPage'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const page = await getPageAsContrib(session, req.params.id)

  const query = req.query as Record<string, unknown>
  const draft = booleanQuery(query.draft, 'draft', true)
  const fullPage = booleanQuery(query.fullPage, 'fullPage', false)
  const anonymous = booleanQuery(query.anonymous, 'anonymous', false)
  // the draft is only shown to the people who can edit the page: there is nothing to see without a session
  if (anonymous && draft) throw httpError(400, 'anonymous needs draft=false: only the published page is shown to visitors')
  if (query.viewport !== undefined && query.viewport !== 'desktop' && query.viewport !== 'mobile') throw httpError(400, 'query parameter "viewport" must be desktop or mobile')
  if (query.portal !== undefined && typeof query.portal !== 'string') throw httpError(400, 'query parameter "portal" must be a portal id')
  const ownerFilter = { 'owner.type': page.owner.type, 'owner.id': page.owner.id }
  let portalId: string | undefined = query.portal ?? page.portals[0] ?? page.requestedPortals[0]
  // a draft only takes its theme from the portal, as in the editor's « Portail de prévisualisation »: any portal
  // of the page's owner, so that a page attached nowhere (all a pages:write session can make) can be reviewed
  if (!portalId && draft) portalId = (await mongo.portals.findOne(ownerFilter, { projection: { _id: 1 }, sort: { _id: 1 } }))?._id
  if (!portalId) {
    throw httpError(400, draft
      ? 'the owner of the page has no portal: there is no theme to render it with'
      : 'the page is attached to no portal: its published version is served nowhere, use draft=true')
  }
  // the published page is only served by the portals it is attached to
  if (!draft && !page.portals.includes(portalId)) {
    throw httpError(400, page.requestedPortals.includes(portalId)
      ? `the page is not published on portal "${portalId}" (only requested): use draft=true`
      : `the page is not attached to portal "${portalId}": use draft=true`)
  }
  const portal = await mongo.portals.findOne({ _id: portalId }, { projection: { _id: 1, ingress: 1, owner: 1 } })
  if (!portal) throw httpError(404, `portal "${portalId}" not found`)
  const linked = page.portals.includes(portalId) || page.requestedPortals.includes(portalId)
  if (!linked && (portal.owner.type !== page.owner.type || portal.owner.id !== page.owner.id)) {
    throw httpError(400, `portal "${portalId}" does not belong to the owner of the page`)
  }

  // the draft renders on the manager of the caller's site; computed before the budget, it may refuse
  const managerUrl = draft ? reqSiteUrl(req) + '/portals-manager' : ''

  // the cheap refusals above come before the budget
  assertPreviewConfigured()
  const retryAfter = consumePreview(session.user.id)
  if (retryAfter) {
    res.set('Retry-After', String(retryAfter))
    throw httpError(429, `too many page previews, retry in ${retryAfter} seconds`)
  }

  // anonymous: no session at all, what a visitor gets (a private dataset empty or refused, a private portal's login)
  const cookie = anonymous ? undefined : await pseudoSessionCookie(session)
  res.json(await inspect(previewTarget(managerUrl, portal, page, draft), cookie, { mobile: query.viewport === 'mobile', fullPage }))
})
