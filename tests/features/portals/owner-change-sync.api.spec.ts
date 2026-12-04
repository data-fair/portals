import { test } from '../../fixtures/login.ts'
import assert from 'node:assert/strict'
import 'dotenv/config'
import { axiosAuth, clean } from '../../support/axios.ts'
import { nhiSession } from '../../support/nhi.ts'
import { dataFairUrl } from '../../support/data-fair.ts'

const orgAdmin = await axiosAuth({ email: 'test_portals_admin@test.com', org: 'test_portals_org1' })

const org = { type: 'organization', id: 'test_portals_org1', name: 'Test Org 1' }
const dep = (department: string) => ({ ...org, department, departmentName: department })

// the departments of the organization whose settings hold the portal's site (null for the root)
const siteHolders = async (portalId: string) => {
  const sites = (await orgAdmin.get(`${dataFairUrl}/api/v1/settings/organization/test_portals_org1:*/publication-sites`)).data as { id: string, department?: string }[]
  return sites.filter(s => s.id === portalId).map(s => s.department ?? null)
}

test.describe('portal owner change', () => {
  test.beforeEach(clean)

  test('the publication site follows the owner and the datasets stay published', async () => {
    const portal = (await orgAdmin.post('/api/portals', { config: { title: 'Moving portal', menu: { children: [] } } })).data
    const dataset = (await orgAdmin.post(`${dataFairUrl}/api/v1/datasets`, { isRest: true, title: 'published', schema: [] })).data
    const ref = `data-fair-portals:${portal._id}`
    await orgAdmin.patch(`${dataFairUrl}/api/v1/datasets/${dataset.id}`, { publicationSites: [ref] })

    await orgAdmin.patch(`/api/portals/${portal._id}`, { owner: dep('dep1') })
    assert.deepEqual(await siteHolders(portal._id), ['dep1'])

    // the agent path syncs through the secret key
    const agent = (await nhiSession('portals:admin')).bearerAx
    await agent.patch(`/api/portals/${portal._id}`, { owner: dep('dep2') })
    assert.deepEqual(await siteHolders(portal._id), ['dep2'])

    await orgAdmin.patch(`/api/portals/${portal._id}`, { owner: org })
    assert.deepEqual(await siteHolders(portal._id), [null])

    assert.deepEqual((await orgAdmin.get(`${dataFairUrl}/api/v1/datasets/${dataset.id}`)).data.publicationSites, [ref])
  })

  test('moving to a department empties the contributor departments', async () => {
    const portal = (await orgAdmin.post('/api/portals', { config: { title: 'Contributed portal', menu: { children: [] } } })).data
    await orgAdmin.patch(`/api/portals/${portal._id}`, { contributorDepartments: ['dep1'] })
    const moved = (await orgAdmin.patch(`/api/portals/${portal._id}`, { owner: dep('dep1') })).data
    assert.deepEqual(moved.contributorDepartments, [])
    assert.deepEqual(await siteHolders(portal._id), ['dep1'])
  })

  test('the organization of a portal cannot change', async () => {
    const portal = (await orgAdmin.post('/api/portals', { config: { title: 'Org portal', menu: { children: [] } } })).data
    await assert.rejects(orgAdmin.patch(`/api/portals/${portal._id}`, { owner: { type: 'organization', id: 'test_portals_org3', name: 'Test Org 3' } }),
      (err: any) => err.status === 400)
    assert.deepEqual(await siteHolders(portal._id), [null])
  })
})
