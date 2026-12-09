import { createReadStream } from 'node:fs'
import FormData from 'form-data'
import { test, expect } from '../../fixtures/portal.ts'
import { axiosAuth, clean } from '../../support/axios.ts'
import { deleteDatasets, seedDataset, seedFileDataset } from '../../support/data-fair.ts'

const user1 = await axiosAuth('test_portals_admin@test.com')

const baseHost = `${process.env.DEV_HOST}:${process.env.NGINX_PORT}`
const portalUrl = (portalId: string, draft = false) => `http://${portalId}${draft ? '.draft' : ''}.portals.${baseHost}`

const fetchHtml = async (request: import('@playwright/test').APIRequestContext, url: string) => {
  const res = await request.get(url, { headers: { 'accept-language': 'fr' }, timeout: 20_000 })
  expect(res.status()).toBe(200)
  return res.text()
}

const hasRobotsNoindex = (html: string) => /<meta[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html) ||
  /<meta[^>]*content=["'][^"']*noindex[^"']*["'][^>]*name=["']robots["']/i.test(html)

const extractMetaContent = (html: string, name: string, attr: 'name' | 'property' = 'name') => {
  const regexA = new RegExp(`<meta[^>]*${attr}=["']${name}["'][^>]*content=["']([^"']*)["']`, 'i')
  const regexB = new RegExp(`<meta[^>]*content=["']([^"']*)["'][^>]*${attr}=["']${name}["']`, 'i')
  const m = html.match(regexA) || html.match(regexB)
  return m?.[1]
}

const extractCanonical = (html: string) => {
  const m = html.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']*)["']/i) ||
    html.match(/<link[^>]*href=["']([^"']*)["'][^>]*rel=["']canonical["']/i)
  return m?.[1]
}

const extractJsonLd = (html: string) => {
  const m = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i)
  if (!m) return null
  return JSON.parse(m[1])
}

// on a dataset page several ld+json scripts coexist (the breadcrumb comes first)
const extractJsonLdOfType = (html: string, type: string) => {
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    const parsed = JSON.parse(m[1])
    if (parsed['@type'] === type) return parsed
  }
  return null
}

// Every <a> start tag whose href attribute is exactly `href` (attribute order agnostic)
const anchorsTo = (html: string, href: string) =>
  [...html.matchAll(/<a\b[^>]*>/gi)].map(m => m[0]).filter(tag => tag.includes(`href="${href}"`))

test.describe('SEO / indexation', () => {
  test.beforeEach(clean)

  test('home indexable when allowRobots=true', async ({ request }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Indexable Portal', description: 'Desc', allowRobots: true, menu: { children: [] } }
    })).data
    await user1.post('/api/pages', {
      type: 'home',
      config: { title: 'Home', elements: [] },
      portals: [portal._id],
      owner: portal.owner
    })

    const html = await fetchHtml(request, portalUrl(portal._id) + '/')
    expect(hasRobotsNoindex(html)).toBe(false)
  })

  test('home noindex when allowRobots=false', async ({ request }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Hidden Portal', allowRobots: false, menu: { children: [] } }
    })).data
    await user1.post('/api/pages', {
      type: 'home',
      config: { title: 'Home', elements: [] },
      portals: [portal._id],
      owner: portal.owner
    })

    const html = await fetchHtml(request, portalUrl(portal._id) + '/')
    expect(hasRobotsNoindex(html)).toBe(true)
  })

  test('home noindex when allowRobots not set (default)', async ({ request }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Default Portal', menu: { children: [] } }
    })).data
    await user1.post('/api/pages', {
      type: 'home',
      config: { title: 'Home', elements: [] },
      portals: [portal._id],
      owner: portal.owner
    })

    const html = await fetchHtml(request, portalUrl(portal._id) + '/')
    expect(hasRobotsNoindex(html)).toBe(true)
  })

  test('draft URL is auth-gated (cannot be crawled anonymously)', async ({ request }) => {
    // Draft URLs trigger middleware/2.auth.ts which forces authentication regardless
    // of portal config. This is the primary protection against indexing of drafts;
    // the noindex meta in app.vue is defense-in-depth.
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Draftable Portal', allowRobots: true, menu: { children: [] } }
    })).data
    // a marker rendered in the portal page body: what must never reach an anonymous crawler
    const draftContent = 'Contenu confidentiel du brouillon'
    await user1.post('/api/pages', {
      type: 'home',
      config: { title: 'Home', elements: [{ type: 'title', content: draftContent, titleSize: 'h2' }] },
      portals: [portal._id],
      owner: portal.owner
    })

    const res = await request.get(portalUrl(portal._id, true) + '/', { timeout: 20_000 })
    const html = await res.text()
    // Anonymous request should not be served the portal HTML — instead the
    // simple-directory login UI is rendered. That login page legitimately carries the
    // site title registered in simple-directory (`<title>… (brouillon)</title>`, cf
    // getSDSites in api/src/portals/service.ts), so only the page content is asserted here.
    expect(html).toContain('/simple-directory/')
    expect(html).not.toContain(draftContent)

    // Production URL is reachable normally and has no noindex
    const prodHtml = await fetchHtml(request, portalUrl(portal._id) + '/')
    expect(hasRobotsNoindex(prodHtml)).toBe(false)
    // the marker does reach the production HTML, so its absence above is meaningful
    expect(prodHtml).toContain(draftContent)
  })

  test('robots.txt reflects portal indexability', async ({ request }) => {
    const indexable = (await user1.post('/api/portals', {
      config: { title: 'A', allowRobots: true, menu: { children: [] } }
    })).data
    await user1.post('/api/pages', { type: 'home', config: { title: 'Home', elements: [] }, portals: [indexable._id], owner: indexable.owner })

    const hidden = (await user1.post('/api/portals', {
      config: { title: 'B', allowRobots: false, menu: { children: [] } }
    })).data
    await user1.post('/api/pages', { type: 'home', config: { title: 'Home', elements: [] }, portals: [hidden._id], owner: hidden.owner })

    const okRobots = await (await request.get(portalUrl(indexable._id) + '/robots.txt')).text()
    // Indexable portals do not restrict the crawl at all: each service says
    // what is indexable with its own headers
    expect(okRobots).toContain('Allow: /')
    expect(okRobots).not.toContain('Disallow')
    expect(okRobots).toContain('Content-Signal: search=yes, ai-train=no, ai-input=yes')
    expect(okRobots).toContain('Sitemap:')

    const koRobots = await (await request.get(portalUrl(hidden._id) + '/robots.txt')).text()
    // Hidden portals expose a minimal blanket Disallow with no Allow rules
    // and no Sitemap.
    expect(koRobots).toContain('Disallow: /')
    expect(koRobots).not.toContain('Allow:')
    expect(koRobots).not.toContain('Sitemap:')
  })

  test('.well-known/security.txt is always served and well-formed (RFC 9116)', async ({ request }) => {
    const withContact = (await user1.post('/api/portals', {
      config: { title: 'Sec A', allowRobots: true, menu: { children: [] } }
    })).data
    const withoutContact = (await user1.post('/api/portals', {
      config: { title: 'Sec B', allowRobots: false, menu: { children: [] }, contactInformations: { email: 'private@example.com' } }
    })).data

    await user1.post('/api/pages', { type: 'contact', config: { title: 'Contact', elements: [] }, portals: [withContact._id], owner: withContact.owner })

    const okWith = await request.get(portalUrl(withContact._id) + '/.well-known/security.txt')
    expect(okWith.status()).toBe(200)
    expect(okWith.headers()['content-type']).toContain('text/plain')
    const withBody = await okWith.text()
    expect(withBody).toContain('Contact: https://github.com/data-fair')
    expect(withBody).toContain(`Contact: ${portalUrl(withContact._id)}/contact`)

    const okWithout = await request.get(portalUrl(withoutContact._id) + '/.well-known/security.txt')
    expect(okWithout.status()).toBe(200)
    const withoutBody = await okWithout.text()
    expect(withoutBody).toContain('Contact: https://github.com/data-fair')
    expect(withoutBody).not.toContain(`${portalUrl(withoutContact._id)}/contact`)

    for (const body of [withBody, withoutBody]) {
      // contactInformations.email is private and must never leak via security.txt.
      expect(body).not.toMatch(/Contact:\s+mailto:/)
      expect(body).not.toContain('private@example.com')
      const expiresMatch = body.match(/^Expires:\s+(\S+)/m)
      expect(expiresMatch, 'Expires field required by RFC 9116').toBeTruthy()
      const expiresAt = new Date(expiresMatch![1])
      const now = Date.now()
      const oneYearFromNow = now + 366 * 24 * 60 * 60 * 1000
      expect(expiresAt.getTime()).toBeGreaterThan(now)
      expect(expiresAt.getTime()).toBeLessThanOrEqual(oneYearFromNow)
      expect(body).toMatch(/^Canonical:\s+http/m)
    }
  })

  test('font assets are served anonymously on a private portal', async ({ request }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Private Portal', authentication: 'required', allowRobots: false, menu: { children: [] } }
    })).data
    const res = await request.get(portalUrl(portal._id) + '/portal/api/font-assets/unknown/font.woff2', { maxRedirects: 0 })
    expect(res.status()).toBe(404)
  })

  test('.well-known/change-password redirects when auth is enabled, 404 otherwise', async ({ request }) => {
    const withAuth = (await user1.post('/api/portals', {
      config: { title: 'Auth Optional', authentication: 'optional', allowRobots: true, menu: { children: [] } }
    })).data
    const noAuth = (await user1.post('/api/portals', {
      config: { title: 'Auth None', authentication: 'none', allowRobots: true, menu: { children: [] } }
    })).data

    const redirected = await request.get(portalUrl(withAuth._id) + '/.well-known/change-password', { maxRedirects: 0 })
    expect(redirected.status()).toBe(302)
    expect(redirected.headers().location).toContain('/simple-directory/login')
    expect(redirected.headers().location).toContain('changePassword')

    const gated = await request.get(portalUrl(noAuth._id) + '/.well-known/change-password', { maxRedirects: 0 })
    expect(gated.status()).toBe(404)
  })

  test('.well-known/api-catalog exposes a valid linkset when allowRobots=true, 404 otherwise (RFC 9727)', async ({ request }) => {
    const indexable = (await user1.post('/api/portals', {
      config: { title: 'Cat A', allowRobots: true, menu: { children: [] } }
    })).data
    const hidden = (await user1.post('/api/portals', {
      config: { title: 'Cat B', allowRobots: false, menu: { children: [] } }
    })).data

    const ok = await request.get(portalUrl(indexable._id) + '/.well-known/api-catalog')
    expect(ok.status()).toBe(200)
    expect(ok.headers()['content-type']).toContain('application/linkset+json')
    const body = await ok.json()
    expect(Array.isArray(body.linkset)).toBe(true)
    expect(body.linkset.length).toBeGreaterThanOrEqual(1)
    const root = body.linkset[0]
    expect(root.anchor).toContain('/data-fair/api/v1')
    expect(root['service-desc'][0].href).toContain('/api-docs.json')
    expect(root['service-doc'][0].href).toContain('/catalog-api-doc')
    expect(root.status[0].href).toContain('/data-fair/api/v1/platform/ping')
    expect(root.collection[0].href).toContain('/datasets')

    const ko = await request.get(portalUrl(hidden._id) + '/.well-known/api-catalog')
    expect(ko.status()).toBe(404)
  })

  test('open graph + canonical + JSON-LD on home', async ({ request }) => {
    const portal = (await user1.post('/api/portals', {
      config: {
        title: 'OG Portal',
        description: 'Description du portail pour SEO',
        allowRobots: true,
        menu: { children: [] }
      }
    })).data
    await user1.post('/api/pages', {
      type: 'home',
      config: {
        title: 'Home',
        elements: [],
        thumbnail: { _id: 'og-image', name: 'og.jpg', mimeType: 'image/jpeg' }
      },
      portals: [portal._id],
      owner: portal.owner
    })

    const url = portalUrl(portal._id) + '/'
    const html = await fetchHtml(request, url)

    // Open Graph
    expect(extractMetaContent(html, 'og:title', 'property')).toBe('OG Portal')
    expect(extractMetaContent(html, 'og:description', 'property')).toBe('Description du portail pour SEO')
    expect(extractMetaContent(html, 'og:type', 'property')).toBe('website')
    expect(extractMetaContent(html, 'og:url', 'property')).toBeTruthy()
    // og:image must be absolute for social network crawlers
    expect(extractMetaContent(html, 'og:image', 'property')).toBe(`${portalUrl(portal._id)}/portal/api/pages/home/home/images/og-image`)

    // Canonical
    const canonical = extractCanonical(html)
    expect(canonical).toBeTruthy()
    expect(canonical).not.toContain('?')

    // JSON-LD
    const jsonLd = extractJsonLd(html)
    expect(jsonLd).toBeTruthy()
    expect(jsonLd['@context']).toBe('https://schema.org')
    expect(jsonLd['@type']).toBe('WebSite')
    expect(jsonLd.name).toBe('OG Portal')
    expect(jsonLd.description).toBe('Description du portail pour SEO')
  })

  test('every URL of a generic page points to the URL of its group', async ({ request }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Grouped pages', allowRobots: true, menu: { children: [] } }
    })).data
    const group = (await user1.post('/api/groups', { title: 'Guides', description: '' })).data
    const grouped = (await user1.post('/api/pages', {
      type: 'generic',
      config: { title: 'Grouped', elements: [], genericMetadata: { slug: 'grouped', group: { _id: group._id, title: group.title, slug: group.slug } } },
      portals: [portal._id],
      owner: portal.owner
    })).data
    await user1.post('/api/pages', {
      type: 'generic',
      config: { title: 'Free', elements: [], genericMetadata: { slug: 'free' } },
      portals: [portal._id],
      owner: portal.owner
    })

    const base = portalUrl(portal._id)
    // every URL a page answers at points to the URL of its actual group, trailing slash dropped
    const variants: Record<string, string> = {
      '/pages-guides/grouped': '/pages-guides/grouped',
      '/pages/grouped': '/pages-guides/grouped',
      '/pages-other/grouped/': '/pages-guides/grouped',
      '/pages/free': '/pages/free',
      '/pages-guides/free': '/pages/free'
    }
    for (const [path, pagePath] of Object.entries(variants)) {
      const html = await fetchHtml(request, base + path)
      expect(extractCanonical(html), path).toBe(base + pagePath)
      expect(extractMetaContent(html, 'og:url', 'property'), path).toBe(base + pagePath)
      expect(extractJsonLdOfType(html, 'WebPage')?.url, path).toBe(base + pagePath)
    }
    // other pages drop the trailing slash from their canonical too
    expect(extractCanonical(await fetchHtml(request, base + '/sitemap/'))).toBe(base + '/sitemap')

    // link preview bots probe og:image with HEAD
    const form = new FormData()
    form.append('body', JSON.stringify({ resource: { type: 'page', _id: grouped._id } }))
    form.append('image', createReadStream('tests/resources/logo.png'))
    const image = (await user1.post('/api/images', form)).data
    const head = await request.head(`${base}/portal/api/pages/generic/grouped/images/${image._id}`)
    expect(head.status()).toBe(200)
    expect(head.headers()['content-type']).toBe(image.mimeType)
  })

  test('sitemap.xml lists every generic page at the URL of its group', async ({ request }) => {
    const group = (await user1.post('/api/groups', { title: 'Guides', description: '' })).data
    // the menu link keeps a stale snapshot, taken before the page moved into the group
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Sitemap portal', allowRobots: true, menu: { children: [{ type: 'generic', title: 'Grouped', pageRef: { slug: 'grouped', title: 'Grouped' } }] } }
    })).data
    for (const [slug, metadata] of [['grouped', { group: { _id: group._id, title: group.title, slug: group.slug } }], ['content-only', {}]] as const) {
      const page = (await user1.post('/api/pages', {
        type: 'generic',
        config: { title: slug, elements: [], genericMetadata: { slug, ...metadata } },
        portals: [portal._id],
        owner: portal.owner
      })).data
      // validating the draft sets configUpdatedAt, the sitemap lastmod
      await user1.post(`/api/pages/${page._id}/draft`)
    }

    const base = portalUrl(portal._id)
    const xml = await fetchHtml(request, base + '/sitemap.xml')
    const entries = Object.fromEntries([...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(m => [m[1].match(/<loc>(.*)<\/loc>/)![1], m[1]]))
    expect(entries[base + '/pages-guides/grouped']).toMatch(/<lastmod>.*<\/lastmod>[\s\S]*<priority>0\.8<\/priority>/)
    expect(entries[base + '/pages/content-only']).toBeTruthy()
    expect(entries[base + '/pages/grouped']).toBeUndefined()
  })

  test('dataset JSON-LD lists the downloads as DataDownload', async ({ request }) => {
    // seeding waits for the data-fair workers to finalize the uploaded file
    test.setTimeout(120_000)

    const portal = (await user1.post('/api/portals', {
      config: { title: 'DataDownload Portal', allowRobots: true, menu: { children: [] } }
    })).data
    await user1.post('/api/pages', { type: 'home', config: { title: 'Home', elements: [] }, portals: [portal._id], owner: portal.owner })

    const fileId = `test-jsonld-file-${Date.now()}`
    const metaId = `test-jsonld-meta-${Date.now()}`
    const seeded = [
      await seedFileDataset(portal._id, { id: fileId, title: 'Jeu avec fichier', csv: 'nom,valeur\nun,1\ndeux,2\n' }),
      await seedDataset(portal._id, { id: metaId, title: 'Jeu sans données' })
    ]
    try {
      const withFile = extractJsonLdOfType(await fetchHtml(request, portalUrl(portal._id) + `/datasets/${fileId}`), 'Dataset')
      expect(withFile).not.toBeNull()
      // the original file and the API exports, all absolute, all typed
      const downloads = withFile.distribution as Array<{ '@type': string, name: string, encodingFormat: string, contentUrl: string }>
      expect(downloads.length).toBeGreaterThanOrEqual(2)
      for (const d of downloads) {
        expect(d['@type']).toBe('DataDownload')
        expect(d.contentUrl).toMatch(/^https?:\/\//)
        expect(d.encodingFormat).toBeTruthy()
      }
      expect(downloads.some(d => d.contentUrl.includes(`/data-fair/api/v1/datasets/${fileId}/data-files/`))).toBe(true)
      expect(downloads.some(d => d.encodingFormat === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')).toBe(true)

      const metaOnly = extractJsonLdOfType(await fetchHtml(request, portalUrl(portal._id) + `/datasets/${metaId}`), 'Dataset')
      expect(metaOnly).not.toBeNull()
      expect(metaOnly.distribution).toBeUndefined()
    } finally {
      await deleteDatasets(seeded)
    }
  })

  test('dataset sub-pages are noindex (table, map, api-doc)', async ({ request }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Sub Portal', allowRobots: true, menu: { children: [] } }
    })).data
    await user1.post('/api/pages', {
      type: 'home',
      config: { title: 'Home', elements: [] },
      portals: [portal._id],
      owner: portal.owner
    })

    // No real dataset is needed: the page component still mounts and calls usePageSeo
    // even when the data-fair fetch returns 404.
    for (const sub of ['table', 'map', 'api-doc']) {
      const html = await fetchHtml(request, portalUrl(portal._id) + `/datasets/fake-slug/${sub}`)
      expect(hasRobotsNoindex(html), `dataset/${sub} should be noindex`).toBe(true)
    }
  })

  test('application full sub-page is noindex', async ({ request }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'App Portal', allowRobots: true, menu: { children: [] } }
    })).data
    await user1.post('/api/pages', {
      type: 'home',
      config: { title: 'Home', elements: [] },
      portals: [portal._id],
      owner: portal.owner
    })

    const html = await fetchHtml(request, portalUrl(portal._id) + '/applications/fake-slug/full')
    expect(hasRobotsNoindex(html)).toBe(true)
  })

  test('catalog-api-doc remains indexable', async ({ request }) => {
    const portal = (await user1.post('/api/portals', {
      config: { title: 'Cat Portal', allowRobots: true, menu: { children: [] } }
    })).data
    await user1.post('/api/pages', {
      type: 'home',
      config: { title: 'Home', elements: [] },
      portals: [portal._id],
      owner: portal.owner
    })

    const html = await fetchHtml(request, portalUrl(portal._id) + '/catalog-api-doc')
    expect(hasRobotsNoindex(html)).toBe(false)
  })

  test('links to the personal space and to the login page are nofollow', async ({ request }) => {
    const portal = (await user1.post('/api/portals', {
      config: {
        title: 'Nofollow Portal',
        allowRobots: true,
        menu: { children: [{ type: 'external', title: 'Mon compte', href: '/me/account' }] },
        footer: {
          copyright: true,
          background: { color: 'primary' },
          rows: [
            {
              columns: 1,
              blocks: [
                { type: 'links', align: 'center', display: 'inline', items: [{ type: 'standard', subtype: 'sitemap', title: 'Plan du site' }] },
                { type: 'buttons', align: 'center', items: [{ type: 'external', title: 'Mes clés', href: '/me/api-keys' }] }
              ]
            }
          ]
        }
      }
    })).data
    const config = {
      title: 'Home',
      elements: [
        { type: 'card', title: 'Proposer une réutilisation', children: [], actions: [], link: { type: 'external', title: 'Proposer', href: '/me/reuses' } },
        { type: 'card', title: 'Site externe', children: [], actions: [], link: { type: 'external', title: 'Exemple', href: 'https://example.com', target: true } },
        { type: 'text', content: 'Depuis votre [espace personnel](/me/reuses) ou le [catalogue](/datasets).' }
      ]
    }
    // publish through the draft flow so the API renders the markdown `_html`
    const page = (await user1.post('/api/pages', { type: 'home', config, portals: [portal._id], owner: portal.owner })).data
    await user1.patch(`/api/pages/${page._id}`, { draftConfig: config })
    await user1.post(`/api/pages/${page._id}/draft`)

    const home = await fetchHtml(request, portalUrl(portal._id) + '/')
    // nav bar item + card overlay + markdown link
    const privateAnchors = [...anchorsTo(home, '/me/account'), ...anchorsTo(home, '/me/reuses')]
    expect(privateAnchors.length).toBeGreaterThanOrEqual(3)
    for (const tag of privateAnchors) expect(tag).toMatch(/rel="[^"]*nofollow/)
    // footer important link
    const footerAnchors = anchorsTo(home, '/me/api-keys')
    expect(footerAnchors.length).toBeGreaterThanOrEqual(1)
    for (const tag of footerAnchors) {
      expect(tag).toMatch(/rel="[^"]*nofollow/)
      expect(tag).toContain('noopener')
    }
    // control: public links keep their current rel
    const publicAnchors = anchorsTo(home, '/datasets')
    expect(publicAnchors.length).toBeGreaterThan(0)
    for (const tag of publicAnchors) expect(tag).not.toContain('nofollow')
    const external = anchorsTo(home, 'https://example.com')
    expect(external.length).toBeGreaterThanOrEqual(1)
    for (const tag of external) expect(tag).toMatch(/rel="noopener external"/)

    const sitemap = await fetchHtml(request, portalUrl(portal._id) + '/sitemap')
    const loginAnchors = [...sitemap.matchAll(/<a\b[^>]*>/gi)].map(m => m[0]).filter(tag => tag.includes('/simple-directory/login'))
    expect(loginAnchors.length).toBe(1)
    expect(loginAnchors[0]).toMatch(/rel="[^"]*nofollow/)
  })
})
