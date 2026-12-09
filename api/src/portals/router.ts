import type { Portal, PortalConfig } from '#types/portal/index.ts'
import { type PushEvent } from '@data-fair/lib-node/events-queue.js'

import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import mongo from '#mongo'
import findUtils from '../utils/find.ts'
import * as postReqBody from '#doc/portals/post-req-body/index.ts'
import * as patchReqBody from '#doc/portals/patch-req-body/index.ts'
import * as postIngressReqBody from '#types/portal-ingress/index.ts'
import { httpError, reqSessionAuthenticated, assertAccountRole, assertAdminMode, reqOrigin, allowAnyScope } from '@data-fair/lib-express'
import { defaultTheme, fillTheme } from '@data-fair/lib-common-types/theme/index.js'
import { hasKoumoulMention } from '#types/portal-config-footer/walk.ts'
import { createPortal, validatePortalDraft, cancelPortalDraft, getPortal, getPortalAsAdmin, portalUrl, patchPortal, deletePortal, sendPortalEvent, changesBody, duplicatePortalConfig } from './service.ts'
import { requireOperationScope } from '../scopes.ts'
import { assertNbPortalsLimit } from '../limits/service.ts'
import { syncHeaders } from './operations.ts'

const router = Router()

export default router

router.get('', requireOperationScope('listPortals'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const params = req.query as Record<string, string>
  // the portals of the account: the role that reads one of them by its id (getPortal). The reference
  // portals of every account (templates to duplicate, a creation step) stay for the admins.
  assertAccountRole(session, session.account, params.isReference === 'true' ? 'admin' : ['admin', 'contrib'])

  const sort = findUtils.sort(req.query.sort || 'createdAt:-1')
  const { skip, size } = findUtils.pagination(req.query)
  // url (the address to give, as getPortal computes it) is not stored: it is read from the ingress, which a select of
  // url alone leaves out of the response (an agent read every ingress redirect)
  const select = params.select?.split(',')
  const withUrl = !select || select.includes('url')
  const ingressForUrl = !!select && withUrl && !select.includes('ingress')
  const project = findUtils.project(ingressForUrl ? params.select + ',ingress.url' : params.select)
  const filters = findUtils.query(params)

  // If isReference=true, we get all references portals, without owner filter
  const query = params.isReference === 'true' ? { isReference: true } : findUtils.filterPermissions(params, session, { contributorDepartments: true })
  const queryWithFilters = Object.assign(filters, query)

  // TODO: account filter for super admins ?

  const [count, results] = await Promise.all([
    mongo.portals.countDocuments(queryWithFilters),
    size ? mongo.portals.find(queryWithFilters).project(project).skip(skip).limit(size).sort(sort).toArray() : []
  ])

  res.json({
    count,
    results: !withUrl
      ? results
      : results.map(portal => {
        const withAddress: Record<string, any> = { ...portal, url: portalUrl(portal as Portal) }
        if (ingressForUrl) delete withAddress.ingress
        return withAddress
      })
  })
})

router.post('', requireOperationScope('createPortal'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)

  const body = postReqBody.returnValid(req.body, { name: 'body' })

  const initialConfig: PortalConfig = {
    title: body.config.title,
    menu: {
      children: []
    },
    authentication: 'optional' as const,
    theme: fillTheme(defaultTheme, defaultTheme),
    header: { show: true, showTitle: true },
    navBar: {},
    breadcrumb: {},
    linksConfig: { underline: 'always' },
    footer: {
      copyright: true,
      background: { color: 'primary' },
      rows: [{
        columns: 1,
        blocks: [{ type: 'links', align: 'center', display: 'inline', items: [{ type: 'standard', subtype: 'sitemap' }] }]
      }]
    },
    datasets: {
      card: {},
      page: {
        metadata: {
          actionButtons: ['download', 'api', 'embed', 'notifications', 'attachments', 'table', 'map', 'schema']
        }
      }
    },
    applications: {
      card: {},
      page: {}
    },
    reuses: { card: {}, page: {} },
    events: { card: {} },
    news: { card: {} },
    socialShares: ['bluesky', 'x', 'facebook', 'linkedin', 'reddit', 'sms', 'whatsapp'],
    socialLinks: {},
    contactInformations: {},
    personal: {
      navigationColor: 'primary',
      hidePages: ['contribute', 'processings'],
      accountPages: []
    },
    defaults: { density: 'comfortable', rounded: 'default' }
  }

  // Prepare config by applying overrides in the expected order:
  // 1) initialConfig
  // 2) duplicated portal config (if any)
  // 3) body.config
  let config = { ...initialConfig }
  const portalId = randomUUID()
  const owner = body.owner ?? session.account
  // before the duplication, a refused creation must not leave copied images behind
  assertAccountRole(session, owner, 'admin')
  await assertNbPortalsLimit(owner)

  // Handle portal duplication if sourcePortalId is provided
  let duplicationEventDetails: PushEvent['body']
  if (body.sourcePortalId) {
    const { config: duplicatedConfig, eventDetails } = await duplicatePortalConfig(session, body.sourcePortalId, portalId, owner)
    config = { ...config, ...duplicatedConfig }
    duplicationEventDetails = eventDetails
    // a new portal is never whiteLabel, a duplicated footer without the Koumoul mention would reject every later save
    if (!hasKoumoulMention(config.footer)) config.footer.copyright = true
  }

  // Finally apply explicit body config overrides
  config = { ...config, ...body.config }

  const portal: Portal = {
    _id: portalId,
    title: config.title,
    owner,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    config,
    draftConfig: config
  }

  await createPortal(portal, reqOrigin(req), { session, headers: syncHeaders(req) })
  sendPortalEvent(portal, 'create', session, duplicationEventDetails)
  res.status(201).json(portal)
})

router.get('/:id', requireOperationScope('getPortal'), async (req, res, next) => {
  const portal = await getPortal(reqSessionAuthenticated(req), req.params.id)
  res.send({ ...portal, url: portalUrl(portal) })
})

/**
 * Get public info about a portal (_id, title and url)
 */
router.get('/:id/public', allowAnyScope, async (req, res, next) => {
  const portal = await mongo.portals.findOne({ _id: req.params.id })
  if (!portal) throw httpError(404, 'portal not found')

  res.json({
    _id: portal._id,
    title: portal.config.title,
    owner: portal.owner,
    url: portalUrl(portal)
  })
})

router.patch('/:id', requireOperationScope('updatePortal'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const portal = await getPortalAsAdmin(session, req.params.id)
  const body = patchReqBody.returnValid(req.body, { name: 'body' })
  const updatedPortal = await patchPortal(portal, body, session, reqOrigin(req), [], syncHeaders(req))

  // Send patch event only if not just draft changed
  const onlyDraftChanged = Object.keys(body).length === 1 && body.draftConfig
  if (!onlyDraftChanged) {
    sendPortalEvent(updatedPortal, 'patch', session, changesBody(Object.keys(body)))
  }

  res.send(updatedPortal)
})

router.delete('/:id', requireOperationScope('deletePortal'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const portal = await getPortalAsAdmin(session, req.params.id)
  await deletePortal(portal, reqOrigin(req), { session, headers: syncHeaders(req) })
  sendPortalEvent(portal, 'delete', session)
  res.status(204).send()
})

router.post('/:id/draft', requireOperationScope('publishPortalDraft'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const portal = await getPortalAsAdmin(session, req.params.id)
  await validatePortalDraft(portal, session, reqOrigin(req), syncHeaders(req))
  res.status(204).send()
})

router.delete('/:id/draft', requireOperationScope('cancelPortalDraft'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const portal = await getPortalAsAdmin(session, req.params.id)
  await cancelPortalDraft(portal, session, reqOrigin(req), syncHeaders(req))
  res.status(204).send()
})

router.post('/:id/ingress', async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  assertAdminMode(session)
  const portal = await getPortalAsAdmin(reqSessionAuthenticated(req), req.params.id)
  const ingress = postIngressReqBody.returnValid(req.body, { name: 'body' })
  await patchPortal(portal, { ingress }, session, reqOrigin(req), ['ingress'], syncHeaders(req))
  res.status(204).send()
})
