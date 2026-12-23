import type { Group } from '#types/group/index.ts'
import { randomUUID } from 'node:crypto'
import slug from 'slugify'
import { Router } from 'express'
import * as postReqBody from '#doc/groups/post-req-body/index.ts'
import * as patchReqBody from '#doc/groups/patch-req-body/index.ts'
import mongo from '#mongo'
import findUtils from '../utils/find.ts'
import { httpError, reqSessionAuthenticated, assertAccountRole } from '@data-fair/lib-express/index.js'
import { createGroup, patchGroup, sendGroupEvent } from './service.ts'
import { requireOperationScope } from '../scopes.ts'

const router = Router()
export default router

router.get('', requireOperationScope('listGroups'), async (req, res) => {
  const session = reqSessionAuthenticated(req)
  // a contributor picks a group in the page editor
  assertAccountRole(session, session.account, ['admin', 'contrib'])

  const params = req.query as Record<string, string>
  const sort = findUtils.sort(params.sort || 'createdAt:-1')
  const { skip, size } = findUtils.pagination(params, 1000)
  const query = findUtils.filterPermissions(params, session)

  const [results, count] = await Promise.all([
    size ? mongo.groups.find(query).skip(skip).limit(size).skip(skip).sort(sort).toArray() : [],
    mongo.groups.countDocuments(query)
  ])

  res.json({ results, count })
})

router.post('', requireOperationScope('createGroup'), async (req, res) => {
  const session = reqSessionAuthenticated(req)
  assertAccountRole(session, session.account, 'admin')

  const body = postReqBody.returnValid(req.body, { name: 'body' })
  const createdAt = new Date().toISOString()
  const group: Group = {
    _id: randomUUID(),
    slug: slug.default(body.title, { lower: true, strict: true }),
    owner: session.account,
    createdAt,
    updatedAt: createdAt,
    description: '',
    ...body
  }

  await createGroup(group)
  sendGroupEvent(group, 'create', session)
  res.status(201).json(group)
})

router.get('/:id', requireOperationScope('getGroup'), async (req, res) => {
  const session = reqSessionAuthenticated(req)
  const group = await mongo.groups.findOne({ _id: req.params.id })
  if (!group) throw httpError(404, `Group "${req.params.id}" not found`)
  assertAccountRole(session, group.owner, 'admin')
  res.json(group)
})

router.patch('/:id', requireOperationScope('updateGroup'), async (req, res) => {
  const session = reqSessionAuthenticated(req)
  const group = await mongo.groups.findOne({ _id: req.params.id })
  if (!group) throw httpError(404, `Group "${req.params.id}" not found`)
  assertAccountRole(session, group.owner, 'admin')

  const body = patchReqBody.returnValid(req.body, { name: 'body' })
  const updatedGroup = await patchGroup(group, body, session)
  sendGroupEvent(updatedGroup, 'patch', session)
  res.send(updatedGroup)
})

router.delete('/:id', requireOperationScope('deleteGroup'), async (req, res) => {
  const session = reqSessionAuthenticated(req)
  const group = await mongo.groups.findOne({ _id: req.params.id })
  if (!group) throw httpError(404, `Group "${req.params.id}" not found`)
  assertAccountRole(session, group.owner, 'admin')
  await mongo.groups.deleteOne({ _id: req.params.id })
  sendGroupEvent(group, 'delete', session)
  res.status(204).send()
})
