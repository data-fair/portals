import { test, expect } from '../../fixtures/login.ts'
import { axiosAuth, clean } from '../../support/axios.ts'

const user1 = await axiosAuth('test_portals_admin@test.com')

// Judged simulations: the agents' draft preview showed the items of a responsive grid stacked one per
// row, as the page editor lays them out to edit them, and agents « fixed » grids that were right once
// published. The read-only renders of a draft show the grid's columns; the editor keeps its list.
test.describe('responsive grid in the draft previews', () => {
  test.slow()
  test.beforeEach(clean)

  const seed = async () => {
    const portal = (await user1.post('/api/portals', { config: { title: 'Grid Portal', menu: { children: [] } } })).data
    const created = (await user1.post('/api/pages', {
      type: 'generic',
      config: {
        title: 'Grid Page',
        elements: [{
          type: 'responsive-grid',
          columns: 2,
          children: [{ type: 'text', content: 'Colonne gauche' }, { type: 'text', content: 'Colonne droite' }]
        }],
        genericMetadata: { slug: 'grid-page' }
      },
      portals: [portal._id],
      owner: portal.owner
    })).data
    return { portal, created }
  }

  test('the read-only draft preview lays the grid out in columns', async ({ page, goToWithAuth }) => {
    const { portal, created } = await seed()
    await page.setViewportSize({ width: 1280, height: 800 })
    await goToWithAuth(`/portals-manager/pages/${created._id}/preview?portal=${portal._id}`, 'test_portals_admin')
    const left = page.getByText('Colonne gauche')
    const right = page.getByText('Colonne droite')
    await expect(left).toBeVisible({ timeout: 30_000 })
    const leftBox = (await left.boundingBox())!
    const rightBox = (await right.boundingBox())!
    expect(Math.abs(leftBox.y - rightBox.y)).toBeLessThan(5)
    expect(rightBox.x).toBeGreaterThan(leftBox.x + 200)
    await expect(page.getByText('Ajouter un bloc à la grille')).toHaveCount(0)
  })

  test('the page editor keeps the grid as an editable list', async ({ page, goToWithAuth }) => {
    const { created } = await seed()
    await goToWithAuth(`/portals-manager/pages/${created._id}/edit-config`, 'test_portals_admin')
    await expect(page.getByText('Ajouter un bloc à la grille').first()).toBeVisible({ timeout: 30_000 })
  })
})
