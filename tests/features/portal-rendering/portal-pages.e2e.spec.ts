import { test, expect } from '../../fixtures/portal.ts'
import { axiosAuth, clean } from '../../support/axios.ts'

const user1 = await axiosAuth('test_portals_admin@test.com')

test.describe('portal rendering', () => {
  test.beforeEach(clean)

  test('should render home page with title element', { tag: '@smoke' }, async ({ page, goToPortal }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Test Portal Home', menu: { children: [] } }
    })).data
    await user1.post('/api/pages', {
      type: 'home',
      config: { title: 'Welcome', elements: [{ type: 'title', content: 'Hello E2E Portal', titleSize: 'h2' }] },
      portals: [portal._id],
      owner: portal.owner
    })

    await goToPortal(portal._id)
    await expect(page.getByText('Hello E2E Portal')).toBeVisible({ timeout: 10_000 })
  })

  test('should render navigation menu and navigate', { tag: '@smoke' }, async ({ page, goToPortal }) => {
    const portal = (await user1.post('/api/portals', {
      config: {
        title: 'Nav Test Portal',
        menu: {
          children: [
            { type: 'standard', subtype: 'datasets' },
            { type: 'standard', subtype: 'contact' }
          ]
        }
      }
    })).data

    // Create home page so the portal has content to render
    await user1.post('/api/pages', {
      type: 'home',
      config: { title: 'Home', elements: [] },
      portals: [portal._id],
      owner: portal.owner
    })
    // Create contact page
    await user1.post('/api/pages', {
      type: 'contact',
      config: { title: 'Contact', elements: [{ type: 'title', content: 'Contactez-nous', titleSize: 'h3' }] },
      portals: [portal._id],
      owner: portal.owner
    })

    await goToPortal(portal._id)
    // Menu items of the main navigation (French labels since i18n_lang=fr): nav-tabs.vue renders tabs
    // in the SSR HTML and strips the tab role after hydration, which a cold dev server can delay
    const nav = page.getByRole('navigation', { name: 'Navigation principale' })
    const menuItem = (name: string) => nav.getByRole('link', { name }).or(nav.getByRole('tab', { name }))
    await expect(menuItem('Catalogue de données')).toBeVisible({ timeout: 20_000 })
    await expect(menuItem('Contact')).toBeVisible()

    // Click contact link and verify navigation
    await menuItem('Contact').click()
    await expect(page).toHaveURL(/\/contact/)
    await expect(page.getByText('Contactez-nous')).toBeVisible({ timeout: 10_000 })
  })

  test('should render generic page with title element', async ({ page, goToPortal }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Generic Page Portal', menu: { children: [] } }
    })).data
    await user1.post('/api/pages', {
      type: 'generic',
      config: {
        title: 'About Us',
        genericMetadata: { slug: 'about-us' },
        elements: [{ type: 'title', content: 'About Our Organization', titleSize: 'h3' }]
      },
      portals: [portal._id],
      owner: portal.owner
    })

    await goToPortal(portal._id, '/pages/about-us')
    await expect(page.getByText('About Our Organization')).toBeVisible({ timeout: 10_000 })
  })

  test('should fit a framed image to a narrow column without cropping it', async ({ page, goToPortal }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Image Portal', menu: { children: [] } }
    })).data
    const url = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1032" height="807"><rect width="1032" height="807" fill="teal"/></svg>')
    await user1.post('/api/pages', {
      type: 'generic',
      config: {
        title: 'Screenshot',
        genericMetadata: { slug: 'screenshot' },
        elements: [{ type: 'image', url, height: 425, fitWidth: true, border: true, rounded: 'lg', title: 'Screenshot', legend: 'Caption' }]
      },
      portals: [portal._id],
      owner: portal.owner
    })

    await page.setViewportSize({ width: 390, height: 844 })
    await goToPortal(portal._id, '/pages/screenshot')
    const img = page.getByRole('img', { name: 'Screenshot' })
    await expect(img).toHaveClass(/\bborder\b.*\brounded-lg\b/)
    const { imgWidth, imgHeight, colWidth } = await img.evaluate((el) => ({
      imgWidth: el.getBoundingClientRect().width,
      imgHeight: el.getBoundingClientRect().height,
      colWidth: el.parentElement!.getBoundingClientRect().width
    }))
    expect(imgWidth).toBeLessThanOrEqual(colWidth)
    expect(imgWidth / imgHeight).toBeCloseTo(1032 / 807, 1)
    // the legend is the figure's caption (RGAA 1.9)
    await expect(page.getByRole('figure', { name: 'Caption' }).getByText('Caption')).toBeVisible()
  })

  test('should enlarge a zoomable image from the keyboard', async ({ page, goToPortal }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Zoom Portal', menu: { children: [] } }
    })).data
    const url = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="teal"/></svg>')
    await user1.post('/api/pages', {
      type: 'generic',
      config: {
        title: 'Zoom',
        genericMetadata: { slug: 'zoom' },
        elements: [{ type: 'image', url, height: 200, title: 'Screenshot', zoomable: true }]
      },
      portals: [portal._id],
      owner: portal.owner
    })

    await goToPortal(portal._id, '/pages/zoom')
    const zoom = page.getByRole('button', { name: "Agrandir l'image : Screenshot" })
    const dialog = page.getByRole('dialog', { name: 'Screenshot' })
    // the button does nothing until the page is hydrated
    await expect(async () => {
      await zoom.press('Enter')
      await expect(dialog).toBeVisible({ timeout: 1000 })
    }).toPass({ timeout: 15_000 })
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(zoom).toBeFocused()
  })

  test('should link the contact phone and mark the required fields', async ({ page, goToPortal }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Contact Portal', menu: { children: [] }, contactInformations: { phone: '+33 2 97 26 22 41' } }
    })).data
    await user1.post('/api/pages', {
      type: 'contact',
      config: { title: 'Contact', elements: [{ type: 'contact', showInfo: true }] },
      portals: [portal._id],
      owner: portal.owner
    })

    await goToPortal(portal._id, '/contact')
    // spaces are not allowed in a tel: URL (W3C validator, RGAA 8.2)
    await expect(page.locator('a[href^="tel:"]')).toHaveAttribute('href', 'tel:+33297262241', { timeout: 10_000 })
    for (const label of ['Email', 'Sujet', 'Message']) {
      await expect(page.getByRole('textbox', { name: label })).toHaveAttribute('aria-required', 'true')
    }
  })

  test('should justify a text block', async ({ page, goToPortal }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Justified Text Portal', menu: { children: [] } }
    })).data
    await user1.post('/api/pages', {
      type: 'home',
      config: { title: 'Home', elements: [{ type: 'text', textAlign: 'justify', content: 'Justified paragraph' }] },
      portals: [portal._id],
      owner: portal.owner
    })

    await goToPortal(portal._id)
    await expect(page.getByText('Justified paragraph')).toHaveCSS('text-align', 'justify', { timeout: 10_000 })
  })

  test('should render app bar and footer', async ({ page, goToPortal }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Layout Test Portal', menu: { children: [] } }
    })).data
    await user1.post('/api/pages', {
      type: 'home',
      config: { title: 'Home', elements: [{ type: 'title', content: 'Layout Test', titleSize: 'h2' }] },
      portals: [portal._id],
      owner: portal.owner
    })

    await goToPortal(portal._id)
    // App bar should be present
    await expect(page.locator('.v-app-bar, .v-toolbar')).toBeVisible({ timeout: 10_000 })
    // Footer should be present
    await expect(page.locator('#footer')).toBeVisible({ timeout: 10_000 })
  })

  test('should render a footer with rows, columns and every block type', async ({ page, goToPortal }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Footer Test Portal', menu: { children: [] } }
    })).data
    const footer = {
      copyright: true,
      background: { color: 'primary' },
      rows: [
        {
          columns: 2,
          disposition: 'right',
          blocks: [
            { type: 'text', align: 'left', markdown: true, content: '**Footer text**' },
            { type: 'social', align: 'center' }
          ],
          blocks2: [
            { type: 'images', align: 'center', height: 40, items: [{ source: 'koumoul' }] },
            { type: 'links', align: 'center', display: 'inline', items: [{ type: 'standard', subtype: 'sitemap', title: 'Site map' }] }
          ]
        },
        {
          columns: 1,
          background: { color: 'secondary' },
          blocks: [
            { type: 'divider', align: 'left', opacity: 0.5, thickness: 2 },
            {
              type: 'buttons',
              align: 'center',
              variant: 'outlined',
              firstVariant: 'flat',
              items: [
                { type: 'standard', subtype: 'contact', title: 'Contact us' },
                { type: 'standard', subtype: 'accessibility', title: 'Accessibility statement' }
              ]
            }
          ]
        },
        {
          columns: 2,
          gutter: 'none',
          align: 'center',
          blocks: [{ type: 'text', align: 'left', markdown: false, content: 'Equal column A' }],
          blocks2: [{ type: 'text', align: 'left', markdown: false, content: 'Equal column B' }],
          // a third list left behind by a wider layout is not rendered
          blocks3: [{ type: 'text', align: 'left', markdown: false, content: 'Hidden column C' }]
        }
      ]
    }
    await user1.patch(`/api/portals/${portal._id}`, { draftConfig: { ...portal.draftConfig, footer, socialLinks: { linkedin: 'https://www.linkedin.com/company/koumoul' } } })
    await user1.post(`/api/portals/${portal._id}/draft`)

    await goToPortal(portal._id)
    const footerLocator = page.locator('#footer')
    await expect(footerLocator).toBeVisible({ timeout: 10_000 })
    await expect(footerLocator.locator('strong', { hasText: 'Footer text' })).toBeVisible()
    await expect(footerLocator.getByRole('link', { name: /Site map/ })).toBeVisible()
    await expect(footerLocator.getByRole('link', { name: /Contact us/ })).toBeVisible()
    await expect(footerLocator.locator('img[src*="koumoul.com"]')).toBeVisible()
    await expect(footerLocator.locator('.v-divider')).toHaveCount(2)
    await expect(footerLocator.locator('.bg-secondary')).toBeVisible()
    await expect(footerLocator.getByText(/Koumoul/).last()).toBeVisible()

    // two equal columns share their row on a desktop viewport instead of stacking full width
    await page.setViewportSize({ width: 1280, height: 720 })
    const equalRow = footerLocator.locator('.v-row').filter({ hasText: 'Equal column A' })
    const equalColumns = equalRow.locator('> .v-col')
    await expect(equalColumns).toHaveCount(2)
    await expect(footerLocator.getByText('Hidden column C')).toHaveCount(0)
    const rowBox = (await equalRow.boundingBox())!
    const firstBox = (await equalColumns.first().boundingBox())!
    const secondBox = (await equalColumns.last().boundingBox())!
    expect(firstBox.y).toBe(secondBox.y)
    expect(firstBox.width).toBeLessThanOrEqual(rowBox.width * 0.55)
    expect(secondBox.width).toBeLessThanOrEqual(rowBox.width * 0.55)

    // the outlined buttons of a block are spaced on their line instead of touching each other
    const contactBox = (await footerLocator.getByRole('link', { name: /Contact us/ }).boundingBox())!
    const accessibilityBox = (await footerLocator.getByRole('link', { name: /Accessibility statement/ }).boundingBox())!
    expect(accessibilityBox.y).toBe(contactBox.y)
    expect(accessibilityBox.x - (contactBox.x + contactBox.width)).toBeGreaterThanOrEqual(8)

    // the first button stands apart (main call to action), every button gets the same case
    const contact = footerLocator.getByRole('link', { name: /Contact us/ })
    const accessibility = footerLocator.getByRole('link', { name: /Accessibility statement/ })
    await expect(contact).toHaveClass(/v-btn--variant-flat/)
    await expect(accessibility).toHaveClass(/v-btn--variant-outlined/)
    await expect(contact).toHaveCSS('text-transform', 'uppercase')
    await expect(accessibility).toHaveCSS('text-transform', 'uppercase')

    // links are list items (RGAA 9.3)
    await expect(footerLocator.getByRole('list').getByRole('listitem').filter({ hasText: 'Site map' })).toHaveCount(1)

    // below lg the footer leaves room for the fixed scroll-to-top button, so it never covers the last links
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(footerLocator).toHaveCSS('padding-bottom', '64px')
    // and the stacked columns of a row follow each other closely
    await expect(footerLocator.locator('.footer-row').first()).toHaveCSS('row-gap', '4px')
  })

  test('should render contact page', async ({ page, goToPortal }) => {
    const portal = (await user1.post('/api/portals', {
      config: {
        title: 'Contact Page Portal',
        menu: { children: [{ type: 'standard', subtype: 'contact' }] }
      }
    })).data
    await user1.post('/api/pages', {
      type: 'contact',
      config: {
        title: 'Nous contacter',
        elements: [{ type: 'title', content: 'Formulaire de contact', titleSize: 'h3' }]
      },
      portals: [portal._id],
      owner: portal.owner
    })

    await goToPortal(portal._id, '/contact')
    await expect(page.getByText('Formulaire de contact')).toBeVisible({ timeout: 10_000 })
  })

  test('should fetch the anonymous action token from the browser, not during SSR', async ({ page, goToPortal }) => {
    const portal = (await user1.post('/api/portals', {
      config: {
        title: 'Contact Form Portal',
        menu: { children: [{ type: 'standard', subtype: 'contact' }] }
      }
    })).data
    await user1.post('/api/pages', {
      type: 'contact',
      config: {
        title: 'Nous contacter',
        elements: [{ type: 'contact' }]
      },
      portals: [portal._id],
      owner: portal.owner
    })

    // fetching the token during SSR would concentrate all portals traffic on a few node IPs
    // and trigger simple-directory's per-IP auth rate limit
    // sent after hydration, which takes 12-13 s under firefox on the unbundled dev portal
    test.slow()
    const tokenRequest = page.waitForRequest(
      request => request.url().includes('/simple-directory/api/auth/anonymous-action'),
      { timeout: 30_000 }
    )
    await goToPortal(portal._id, '/contact')
    await tokenRequest
    await expect(page.getByLabel('Email')).toBeVisible({ timeout: 10_000 })
  })
})
