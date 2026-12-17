import { test, expect } from '../../fixtures/portal.ts'
import { axiosAuth, clean } from '../../support/axios.ts'

const user1 = await axiosAuth('test_portals_admin@test.com')

test.describe('content 404 document title', () => {
  test.beforeEach(clean)

  test('a missing content page gets a distinct document title', async ({ page, goToPortal }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Erreur Portal', menu: { children: [] } }
    })).data

    await goToPortal(portal._id, '/pages/page-inexistante')
    await expect(page).toHaveTitle('Page introuvable - Erreur Portal', { timeout: 10_000 })
    await expect(page.getByRole('heading', { name: 'La page demandée n\'existe pas.' })).toBeVisible()
  })
})

test.describe('default error illustration', () => {
  test.beforeEach(clean)

  test('fits in the width of a phone', async ({ page, goToPortal }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Erreur Portal', menu: { children: [] } }
    })).data

    await page.setViewportSize({ width: 390, height: 844 })
    await goToPortal(portal._id, '/pages/page-inexistante')
    const illustration = page.locator('#contenu svg[viewBox="0 0 1074.392 584.231"]')
    await expect(illustration).toBeVisible({ timeout: 10_000 })
    const box = (await illustration.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(390)
  })
})
