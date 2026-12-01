import type { Reuse } from '#types/reuse/index.ts'
import { randomUUID } from 'node:crypto'
import slug from 'slugify'
import { Router } from 'express'
import mongo from '#mongo'
import findUtils from '../utils/find.ts'
import { reuseFacets } from './aggregations.ts'
import * as postReqBody from '#doc/reuses/post-req-body/index.ts'
import * as patchReqBody from '#doc/reuses/patch-req-body/index.ts'
import { reqSessionAuthenticated, assertAccountRole, httpError, reqSiteUrl } from '@data-fair/lib-express/index.js'
import { backOfficeLinks } from '../portals/service.ts'
import { createReuse, getReuseAsAdmin, getReuseAsAdminOrSubmitter, patchReuse, deleteReuse, sendReuseEvent, validateReuseDraft, cancelReuseDraft, submitReuse } from './service.ts'
import { requireOperationScope } from '../scopes.ts'

const router = Router()
export default router

router.get('', requireOperationScope('listReuses'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  assertAccountRole(session, session.account, 'admin')

  const params = req.query as Record<string, string>
  const sort = findUtils.sort(params.sort || 'createdAt:-1')
  const { skip, size } = findUtils.pagination(params)
  const project = findUtils.project(params.select)
  const filters = findUtils.query(params, { portal: 'portals', requestedPortal: 'requestedPortals' })

  // Filter by submitter instead of owner if isSubmitter=true
  let query: Record<string, any> = {}
  if (params.isSubmitter === 'true') {
    query['submitter.type'] = session.account.type
    query['submitter.id'] = session.account.id
    if (session.account.department) query['submitter.department'] = session.account.department
  } else query = findUtils.filterPermissions(params, session)

  const queryWithFilters = Object.assign(filters, query)

  const [count, results, facets] = await Promise.all([
    mongo.reuses.countDocuments(queryWithFilters),
    size ? mongo.reuses.find(queryWithFilters).project(project).skip(skip).limit(size).sort(sort).toArray() : [],
    mongo.reuses.aggregate(reuseFacets(query)).toArray()
  ])

  const siteUrl = reqSiteUrl(req)
  res.json({ results: results.map(reuse => ({ ...reuse, ...backOfficeLinks(siteUrl, 'reuses', reuse as Reuse) })), count, facets: facets[0] })
})

router.post('', requireOperationScope('createReuse'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)

  const body = postReqBody.returnValid(req.body, { name: 'body' })
  const createdAt = new Date().toISOString()
  const config = { ...body.config }
  const reuseId = randomUUID()
  const owner = body.owner ?? session.account

  // Generate slug from title
  const baseSlug = slug.default(config.title, { lower: true, strict: true })
  let uniqueSlug = baseSlug
  let counter = 1

  // Check if slug already exists for this owner
  while (true) {
    const existing = await mongo.reuses.findOne({
      'owner.type': owner.type,
      'owner.id': owner.id,
      slug: uniqueSlug
    })
    if (!existing) break
    uniqueSlug = `${baseSlug}-${counter}`
    counter++
  }

  const reuse: Reuse = {
    _id: reuseId,
    title: config.title,
    slug: uniqueSlug,
    owner,
    createdAt,
    updatedAt: createdAt,
    config,
    draftConfig: config,
    portals: body.portals || [],
    requestedPortals: []
  }
  assertAccountRole(session, reuse.owner, 'admin')

  await createReuse(reuse)

  sendReuseEvent(reuse, 'create', session)
  res.status(201).json(reuse)
})

router.get('/:id', requireOperationScope('getReuse'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const reuse = await getReuseAsAdminOrSubmitter(session, req.params.id)
  res.send({ ...reuse, ...backOfficeLinks(reqSiteUrl(req), 'reuses', reuse) })
})

router.patch('/:id', requireOperationScope('updateReuse'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const reuse = await getReuseAsAdmin(session, req.params.id)
  const body = patchReqBody.returnValid(req.body, { name: 'body' })
  const updatedReuse = await patchReuse(reuse, body, session)

  // Send patch event only if not just draft changed
  const onlyDraftChanged = Object.keys(body).length === 1 && body.draftConfig
  if (!onlyDraftChanged) {
    const hasOtherChanges = Object.keys(body).some(key => key !== 'portals' && key !== 'draftConfig')
    if (hasOtherChanges) {
      sendReuseEvent(updatedReuse, 'patch', session)
    }
  }

  res.send(updatedReuse)
})

router.delete('/:id', requireOperationScope('deleteReuse'), async (req, res, next) => {
  const reuse = await getReuseAsAdmin(reqSessionAuthenticated(req), req.params.id)
  await deleteReuse(reuse)
  sendReuseEvent(reuse, 'delete', reqSessionAuthenticated(req))
  res.status(204).send()
})

router.post('/:id/draft', requireOperationScope('publishReuseDraft'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const reuse = await getReuseAsAdmin(session, req.params.id)
  await validateReuseDraft(reuse, session)
  res.status(204).send()
})

router.delete('/:id/draft', requireOperationScope('cancelReuseDraft'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const reuse = await getReuseAsAdmin(session, req.params.id)
  await cancelReuseDraft(reuse, session)
  res.status(204).send()
})

router.post('/:id/submit', requireOperationScope('submitReuse'), async (req, res, next) => {
  const session = reqSessionAuthenticated(req)
  const reuse = await getReuseAsAdmin(session, req.params.id)
  const portalId = req.body.portalId as string

  if (!portalId) throw httpError(400, 'portalId is required')
  await submitReuse(reuse, portalId, session)
  res.status(204).send()
})
