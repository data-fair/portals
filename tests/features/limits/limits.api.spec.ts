import { test } from '../../fixtures/login.ts'
import assert from 'node:assert/strict'
import 'dotenv/config'
import { clean, axios, axiosAuth } from '../../support/axios.ts'

const anonymous = axios()
const orgAdmin = await axiosAuth({ email: 'test_portals_admin@test.com', org: 'test_portals_org1' })
const otherUser = await axiosAuth('test_portals_alone@test.com')
const key = 'secret-limits'

test.describe('limits', () => {
  test.beforeEach(clean)

  test('should count pages and block creation once the limit is reached', async () => {
    let limits = (await orgAdmin.get('/api/limits/organization/test_portals_org1')).data
    assert.deepEqual(limits.portals_nb_pages, { limit: -1, consumption: 0 })
    assert.deepEqual(limits.portals_nb_domains, { limit: -1, consumption: 0 })
    assert.equal(limits.defaults, true)

    // consumption sent by customers is ignored, it is always counted
    // customers spreads its subscription account, the extra keys are dropped instead of rejected
    await anonymous.post('/api/limits/organization/test_portals_org1', {
      type: 'organization',
      id: 'test_portals_org1',
      name: 'Test org 1',
      department: 'dep1',
      departmentName: 'Department 1',
      lastUpdate: new Date().toISOString(),
      portals_nb_pages: { limit: 1, consumption: 12 },
      portals_nb_domains: { limit: 2, consumption: 12 }
    }, { params: { key } })

    await orgAdmin.post('/api/pages', { type: 'generic', config: { title: 'Page 1', elements: [] } })
    limits = (await orgAdmin.get('/api/limits/organization/test_portals_org1')).data
    assert.deepEqual(limits.portals_nb_pages, { limit: 1, consumption: 1 })
    assert.deepEqual(limits.portals_nb_domains, { limit: 2, consumption: 0 })
    assert.equal(limits.defaults, undefined)

    await assert.rejects(
      orgAdmin.post('/api/pages', { type: 'home', config: { title: 'Page 2', elements: [] } }),
      { status: 429 }
    )
  })

  test('should count every portal and block creation once the limit is reached', async () => {
    await anonymous.post('/api/limits/organization/test_portals_org1', {
      lastUpdate: new Date().toISOString(),
      portals_nb_domains: { limit: 1 }
    }, { params: { key } })

    // a portal without a domain counts too
    await orgAdmin.post('/api/portals', { config: { title: 'Portal 1' } })
    const limits = (await orgAdmin.get('/api/limits/organization/test_portals_org1')).data
    assert.deepEqual(limits.portals_nb_domains, { limit: 1, consumption: 1 })

    await assert.rejects(
      orgAdmin.post('/api/portals', { config: { title: 'Portal 2' } }),
      { status: 429 }
    )
  })

  test('should restrict access to limits', async () => {
    await assert.rejects(anonymous.post('/api/limits/organization/test_portals_org1', { lastUpdate: new Date().toISOString() }), { status: 401 })
    await assert.rejects(anonymous.post('/api/limits/organization/test_portals_org1', { lastUpdate: new Date().toISOString() }, { params: { key: 'wrong' } }), { status: 401 })
    await assert.rejects(otherUser.get('/api/limits/organization/test_portals_org1'), { status: 403 })
    await assert.rejects(orgAdmin.get('/api/limits'), { status: 403 })
    // filtered on a test account, the dev database can hold limits pushed by a local customers
    const list = (await anonymous.get('/api/limits', { params: { key, id: 'test_portals_org1' } })).data
    assert.equal(list.count, 0)
  })
})
