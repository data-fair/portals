import { test } from '../../fixtures/login.ts'
import assert from 'node:assert/strict'
import { axiosAuth, clean } from '../../support/axios.ts'
import { nhiSession } from '../../support/nhi.ts'
import { MongoClient } from 'mongodb'
import { mongoUrl } from '../../support/mongo.ts'

// the test NHI is admin of test_portals_org1, as orgAdmin
const orgAdmin = await axiosAuth({ email: 'test_portals_admin@test.com', org: 'test_portals_org1' })
const orgContrib = await axiosAuth({ email: 'test_portals_contrib@test.com', org: 'test_portals_org1' })
const outsider = await axiosAuth('test_portals_alone@test.com')

const statusOf = async (promise: Promise<any>) => {
  try {
    return (await promise).status
  } catch (err: any) {
    if (!err.status) throw err
    return err.status as number
  }
}

// old editors stored properties the schema rejects (leftovers of an element type switch): they are
// injected directly in the database of the dev API
const injectLegacyData = async (pageId: string, mongoPatch: Record<string, any>) => {
  const client = await MongoClient.connect(mongoUrl)
  try {
    const result = await client.db().collection('pages').updateOne({ _id: pageId as any }, mongoPatch)
    if (result.matchedCount !== 1) throw new Error(`mongo legacy data injection matched ${result.matchedCount} pages`)
  } finally {
    await client.close()
  }
}

const createPage = async () => (await orgAdmin.post('/api/pages', {
  type: 'generic',
  config: { title: 'Draft page', elements: [], genericMetadata: { slug: 'draft-page' } }
})).data

test.describe('page draft config', () => {
  test.beforeEach(clean)

  test('a whole draft config is saved and read back with its rendered markdown', async () => {
    const page = await createPage()
    const draftConfig = { title: 'Edited', elements: [{ type: 'text', content: 'Un **texte**.' }], genericMetadata: { slug: 'draft-page' } }
    const saved = (await orgAdmin.put(`/api/pages/${page._id}/draft-config`, draftConfig)).data
    assert.match(saved.elements[0]._html, /<strong>texte<\/strong>/)
    assert.deepEqual(saved._toc, [])

    const read = (await orgAdmin.get(`/api/pages/${page._id}/draft-config`)).data
    assert.deepEqual(read, saved)
    // the published config is untouched, and the stored document is the one read back
    const stored = (await orgAdmin.get(`/api/pages/${page._id}`)).data
    assert.equal(stored.config.title, 'Draft page')
    assert.deepEqual(stored.draftConfig, read)
    // what is read is accepted as is
    assert.equal(await statusOf(orgAdmin.put(`/api/pages/${page._id}/draft-config`, read)), 200)
  })

  // whoever changes or publishes a page must see that someone's change is waiting in its draft: publishing puts the
  // whole draft live, that change included
  test('a page says whether its draft differs from its live configuration', async () => {
    const page = await createPage()
    const hasDraft = async () => (await orgAdmin.get(`/api/pages/${page._id}`)).data.hasDraft
    const listed = async (select?: string) =>
      (await orgAdmin.get('/api/pages', { params: select ? { select } : {} })).data.results.find((p: any) => p._id === page._id)
    assert.equal(await hasDraft(), false)
    assert.equal((await listed('_id,title,hasDraft')).hasDraft, false)

    await orgAdmin.put(`/api/pages/${page._id}/draft-config`, { title: 'Draft page', elements: [{ type: 'text', content: 'Pending.' }], genericMetadata: { slug: 'draft-page' } })
    assert.equal(await hasDraft(), true)
    const selected = await listed('_id,title,hasDraft')
    assert.equal(selected.hasDraft, true)
    // only the fields selected: the two configurations read to compare are not sent
    assert.equal(selected.config, undefined)
    assert.equal(selected.draftConfig, undefined)

    await orgAdmin.post(`/api/pages/${page._id}/draft`)
    assert.equal(await hasDraft(), false)
    await orgAdmin.put(`/api/pages/${page._id}/draft-config`, { title: 'Draft page', elements: [], genericMetadata: { slug: 'draft-page' } })
    assert.equal(await hasDraft(), true)
    await orgAdmin.delete(`/api/pages/${page._id}/draft`)
    assert.equal(await hasDraft(), false)
  })

  test('a stored draft with leftover properties is read healed, and saved again as read', async () => {
    const page = (await orgAdmin.post('/api/pages', {
      type: 'generic',
      config: { title: 'Legacy page', elements: [{ uuid: 'el000001', type: 'title', titleSize: 'h3', content: 'hello' }], genericMetadata: { slug: 'legacy-page' } }
    })).data
    await injectLegacyData(page._id, { $set: { 'draftConfig.elements.0.mb': 0 } })
    assert.equal((await orgAdmin.get(`/api/pages/${page._id}`)).data.draftConfig.elements[0].mb, 0)

    const read = (await orgAdmin.get(`/api/pages/${page._id}/draft-config`)).data
    assert.equal(read.elements[0].mb, undefined)
    assert.equal(read.elements[0].content, 'hello')
    const saved = (await orgAdmin.put(`/api/pages/${page._id}/draft-config`, read)).data
    assert.deepEqual(saved, read)
    // a leftover sent back is stripped the same way
    const resaved = (await orgAdmin.put(`/api/pages/${page._id}/draft-config`, { ...read, elements: [{ ...read.elements[0], mb: 0 }] })).data
    assert.equal(resaved.elements[0].mb, undefined)
  })

  test('an invalid draft config is refused with the validation message', async () => {
    const page = await createPage()
    await assert.rejects(
      orgAdmin.put(`/api/pages/${page._id}/draft-config`, { elements: [] }),
      (err: any) => err.status === 400 && /title/.test(err.data)
    )
  })

  // one change put live while someone else's change waits in the draft: the given configuration goes live, the draft
  // is left as it is
  test('a given configuration is published, rendered, the draft left as it is', async () => {
    const page = await createPage()
    const pending = { title: 'Draft page', elements: [{ type: 'text', content: 'A **pending** change.' }], genericMetadata: { slug: 'draft-page' } }
    await orgAdmin.put(`/api/pages/${page._id}/draft-config`, pending)
    const live = { title: 'Published', elements: [{ type: 'text', content: 'Un **texte**.' }], genericMetadata: { slug: 'draft-page' } }
    const published = (await orgAdmin.put(`/api/pages/${page._id}/config`, live)).data
    assert.match(published.elements[0]._html, /<strong>texte<\/strong>/)
    assert.deepEqual(published._toc, [])
    const stored = (await orgAdmin.get(`/api/pages/${page._id}`)).data
    assert.equal(stored.config.title, 'Published')
    assert.ok(stored.configUpdatedAt)
    assert.match(JSON.stringify(stored.draftConfig), /A \*\*pending\*\* change/, 'the draft is untouched')
    assert.deepEqual((await orgAdmin.get(`/api/pages/${page._id}/config`)).data, stored.config)
    // what is read is accepted as is
    assert.equal(await statusOf(orgAdmin.put(`/api/pages/${page._id}/config`, stored.config)), 200)
  })

  test('publishing a given configuration is the admin tier\'s, as publishing the draft; reading it the read tier\'s', async () => {
    const page = await createPage()
    const body = { title: 'Live', elements: [], genericMetadata: { slug: 'draft-page' } }
    const read = (await nhiSession('pages:read')).bearerAx
    assert.equal(await statusOf(read.get(`/api/pages/${page._id}/config`)), 200)
    assert.equal(await statusOf((await nhiSession('pages:write')).bearerAx.put(`/api/pages/${page._id}/config`, body)), 403)
    assert.equal(await statusOf((await nhiSession('pages:admin')).bearerAx.put(`/api/pages/${page._id}/config`, body)), 200)
    assert.equal(await statusOf(outsider.put(`/api/pages/${page._id}/config`, body)), 403)
    await assert.rejects(orgAdmin.put(`/api/pages/${page._id}/config`, { elements: [] }), (err: any) => err.status === 400)
  })

  test('a contributor of the owner edits the draft, an outsider cannot', async () => {
    const page = await createPage()
    assert.equal(await statusOf(orgContrib.put(`/api/pages/${page._id}/draft-config`, { title: 'By contrib', elements: [], genericMetadata: { slug: 'draft-page' } })), 200)
    assert.equal(await statusOf(outsider.get(`/api/pages/${page._id}/draft-config`)), 403)
    assert.equal(await statusOf(outsider.put(`/api/pages/${page._id}/draft-config`, { title: 'By outsider', elements: [] })), 403)
  })

  test('the read tier reads the draft config and its schema, the write tier saves it', async () => {
    const page = await createPage()
    const read = (await nhiSession('pages:read')).bearerAx
    assert.equal(await statusOf(read.get(`/api/pages/${page._id}/draft-config`)), 200)
    assert.equal(await statusOf(read.get(`/api/pages/${page._id}/draft-config/schema`)), 200)
    assert.equal(await statusOf(read.put(`/api/pages/${page._id}/draft-config`, { title: 'Read', elements: [], genericMetadata: { slug: 'draft-page' } })), 403)
    const write = (await nhiSession('pages:write')).bearerAx
    assert.equal(await statusOf(write.put(`/api/pages/${page._id}/draft-config`, { title: 'Write', elements: [], genericMetadata: { slug: 'draft-page' } })), 200)
  })

  test('the schema of the draft config is the page editor form for the type of the page', async () => {
    const page = await createPage()
    const res = await orgAdmin.get(`/api/pages/${page._id}/draft-config/schema`)
    assert.equal(res.data.title, 'PageConfigSimple')
    assert.ok(res.data.properties.elements)
    assert.equal(res.data.properties.genericMetadata.layout.if, '("generic") === "generic"')
    assert.equal(res.data.properties.eventMetadata.layout.if, '("generic") === "event"')
    assert.ok(!JSON.stringify(res.data).includes('"$ref":"https://'), 'refs are local')
    assert.ok(!JSON.stringify(res.data).includes('context.pages'), 'no expression reads the form context')
    assert.equal(await statusOf(outsider.get(`/api/pages/${page._id}/draft-config/schema`)), 403)
  })
})
