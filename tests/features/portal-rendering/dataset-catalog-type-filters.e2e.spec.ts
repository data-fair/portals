// The dataset type filter and the static dataset types both narrow the data-fair query.
import { test, expect } from '../../fixtures/portal.ts'
import { axiosAuth, clean } from '../../support/axios.ts'

const user1 = await axiosAuth('test_portals_admin@test.com')

test.describe('datasets catalog type filters', () => {
  test.beforeEach(clean)

  test('the dataset type select and the static types reach data-fair', async ({ page, goToPortal }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Type Filters Portal', menu: { children: [] } }
    })).data
    await user1.post('/api/pages', {
      type: 'datasets',
      config: {
        title: 'Catalogue',
        elements: [{
          uuid: 'dc1',
          type: 'datasets-catalog',
          columns: 2,
          filters: { items: ['queryable'] },
          staticFilters: { types: ['file', 'rest', 'metaOnly'] }
        }]
      },
      portals: [portal._id],
      owner: portal.owner
    })

    const queries: URLSearchParams[] = []
    page.on('request', request => {
      const url = new URL(request.url())
      if (url.pathname === '/data-fair/api/v1/datasets') queries.push(url.searchParams)
    })

    await goToPortal(portal._id, '/datasets')
    const select = page.getByRole('combobox', { name: 'Type de jeu de données' })
    await expect(select).toBeVisible({ timeout: 10_000 })

    // a click before hydration opens nothing, retry until the menu shows
    const pick = async (option: string) => {
      await expect.poll(async () => {
        if (await select.getAttribute('aria-expanded') !== 'true') await page.locator('.v-field', { has: select }).click()
        return page.getByRole('option', { name: option }).isVisible()
      }, { timeout: 15_000 }).toBe(true)
      await page.getByRole('option', { name: option }).click()
    }

    await pick('Données disponibles')
    await expect.poll(() => queries.some(q => q.get('queryable') === 'true')).toBe(true)
    expect(queries.find(q => q.get('queryable') === 'true')!.get('type')).toBe('file,rest,metaOnly')

    await pick('Métadonnées seules')
    await expect.poll(() => queries.some(q => q.get('type') === 'metaOnly' && !q.has('queryable'))).toBe(true)
  })
})
