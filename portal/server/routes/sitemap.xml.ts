import type { MenuItem, LinkItem } from '#api/types/portal'
import type { Page } from '#api/types/page'
import type { RequestPortal } from '~~/server/middleware/1.get-portal'

import { footerLinkItems } from '../../../api/types/portal-config-footer/walk.ts'
import { portalMongo } from '~~/server/plugins/mongo'
import { expandGroupPagesMenus, resolvePageRefs } from '../../app/utils/page-refs'

interface SitemapUrl {
  loc: string
  lastmod?: string
  priority: string
}

export default defineEventHandler(async (event) => {
  const portal: RequestPortal = event.context.portal
  const requestURL = getRequestURL(event, { xForwardedHost: true, xForwardedProto: true })
  const baseUrl = requestURL.origin

  const sitemapUrls: SitemapUrl[] = []

  // Helper function to format date to ISO 8601 (required for sitemap)
  const formatDate = (date: string | Date | undefined): string | undefined => {
    if (!date) return undefined
    return new Date(date).toISOString().split('T')[0]
  }

  // Helper function to create full URL
  const fullUrl = (path: string): string => { return baseUrl + path }

  // Generic pages published on this portal, at the URL of their actual group
  // (links only keep a snapshot of the group, stale once the page moves)
  const genericPages = await portalMongo.pages.find<Pick<Page, 'config' | 'configUpdatedAt'>>(
    {
      type: 'generic',
      'owner.type': portal.owner.type,
      'owner.id': portal.owner.id,
      [portal.staging ? 'requestedPortals' : 'portals']: portal._id
    },
    { projection: { 'config.genericMetadata': 1, configUpdatedAt: 1 }, limit: 1000 }
  ).toArray()
  const genericPaths = new Map<string, string>()
  for (const page of genericPages) {
    const metadata = page.config.genericMetadata
    if (metadata?.slug) genericPaths.set(metadata.slug, `/pages${metadata.group ? `-${metadata.group.slug}` : ''}/${metadata.slug}`)
  }

  const portalPages = await getPortalPages(portal)
  // the menu may still point to a page that is no longer published
  const isMissing = (pageRef: { _id?: string }) => !!pageRef._id && !portalPages.has(pageRef._id)

  // Helper function to resolve link from menu item
  const resolveLink = (link: LinkItem | MenuItem): string | undefined => {
    switch (link.type) {
      case 'standard': {
        switch (link.subtype) {
          case 'home': return '/'
          case 'contact': return '/contact'
          case 'accessibility': return '/accessibility'
          case 'terms-of-service': return '/terms-of-service'
          case 'legal-notice': return '/legal-notice'
          case 'privacy-policy': return '/privacy-policy'
          case 'cookie-policy': return '/cookie-policy'
          case 'datasets': return '/datasets'
          case 'applications': return '/applications'
          case 'reuses': return '/reuses'
          case 'event-catalog': return '/event'
          case 'news-catalog': return '/news'
          case 'sitemap': return '/sitemap'
          case 'catalog-api-doc': return '/catalog-api-doc'
          default: return undefined
        }
      }
      case 'event': return link.pageRef && !isMissing(link.pageRef) ? `/event/${link.pageRef.slug}` : undefined
      case 'news': return link.pageRef && !isMissing(link.pageRef) ? `/news/${link.pageRef.slug}` : undefined
      case 'generic': return link.pageRef ? genericPaths.get(link.pageRef.slug) : undefined
      case 'external': return link.href
      default: return undefined
    }
  }

  // Collect all internal paths from menu items recursively
  const collectMenuPaths = (items: (MenuItem | LinkItem)[], priority: number = 0.8): SitemapUrl[] => {
    const urls: SitemapUrl[] = []

    const processItem = (item: MenuItem | LinkItem, currentPriority: number) => {
      if (item.type === 'submenu' && 'children' in item && item.children) {
        if (item.headerPage) processItem({ type: 'generic', pageRef: item.headerPage }, currentPriority)
        // Process children with slightly lower priority
        item.children.forEach(child => processItem(child, Math.max(currentPriority - 0.1, 0.5)))
      } else if (item.type !== 'external') {
        const path = resolveLink(item)
        if (path) {
          urls.push({
            loc: fullUrl(path),
            priority: currentPriority.toFixed(1)
          })
        }
      }
    }

    items.forEach(item => processItem(item, priority))
    return urls
  }

  // Home page - highest priority
  // Check if there's a custom home page
  const homePage = await portalMongo.pages.findOne<Pick<Page, 'configUpdatedAt'>>(
    {
      type: 'home',
      'owner.type': portal.owner.type,
      'owner.id': portal.owner.id,
      [portal.staging ? 'requestedPortals' : 'portals']: portal._id
    },
    { projection: { configUpdatedAt: 1 } }
  )
  sitemapUrls.push({
    loc: fullUrl('/'),
    lastmod: homePage?.configUpdatedAt ? formatDate(homePage.configUpdatedAt) : undefined,
    priority: '1.0'
  })

  // Add main navigation pages
  expandGroupPagesMenus(portal.config.menu.children, portalPages)
  resolvePageRefs(portal.config, portalPages)
  const navigationUrls = collectMenuPaths(portal.config.menu.children, 0.8)
  sitemapUrls.push(...navigationUrls)

  // Add footer links and buttons
  const footerLinks = footerLinkItems(portal.config.footer)
  sitemapUrls.push(...collectMenuPaths(footerLinks.links, 0.6))
  sitemapUrls.push(...collectMenuPaths(footerLinks.buttons, 0.7))

  // Fetch and add event pages with their update dates
  const eventsResponse = await portalMongo.pages.find<Pick<Page, 'config' | 'configUpdatedAt'>>(
    {
      type: 'event',
      'owner.type': portal.owner.type,
      'owner.id': portal.owner.id,
      [portal.staging ? 'requestedPortals' : 'portals']: portal._id
    },
    { projection: { config: 1, configUpdatedAt: 1 }, limit: 1000 }
  ).toArray()

  for (const event of eventsResponse) {
    if (event.config.eventMetadata?.slug) {
      sitemapUrls.push({
        loc: fullUrl(`/event/${event.config.eventMetadata.slug}`),
        lastmod: event.configUpdatedAt ? formatDate(event.configUpdatedAt) : undefined,
        priority: '0.5'
      })
    }
  }

  // Fetch and add news pages with their update dates
  const newsResponse = await portalMongo.pages.find<Pick<Page, 'config' | 'configUpdatedAt'>>(
    {
      type: 'news',
      'owner.type': portal.owner.type,
      'owner.id': portal.owner.id,
      [portal.staging ? 'requestedPortals' : 'portals']: portal._id
    },
    { projection: { config: 1, configUpdatedAt: 1 }, limit: 1000 }
  ).toArray()

  for (const news of newsResponse) {
    if (news.config.newsMetadata?.slug) {
      sitemapUrls.push({
        loc: fullUrl(`/news/${news.config.newsMetadata.slug}`),
        lastmod: news.configUpdatedAt ? formatDate(news.configUpdatedAt) : undefined,
        priority: '0.5'
      })
    }
  }

  // Add generic pages, including the ones only reachable from page content
  for (const page of genericPages) {
    const path = genericPaths.get(page.config.genericMetadata?.slug ?? '')
    if (path) {
      sitemapUrls.push({
        loc: fullUrl(path),
        lastmod: page.configUpdatedAt ? formatDate(page.configUpdatedAt) : undefined,
        priority: '0.5'
      })
    }
  }

  // Fetch and add datasets published on this portal
  const datasetsResponse = await $fetch<{ count: number, results: Array<{ slug: string; updatedAt: string }> }>(
    baseUrl + '/data-fair/api/v1/datasets',
    {
      query: {
        select: 'slug,updatedAt',
        size: 1000,
        publicationSites: `data-fair-portals:${portal._id}`
      }
    }
  )

  if (datasetsResponse?.results) {
    for (const dataset of datasetsResponse.results) {
      if (dataset.slug) {
        sitemapUrls.push({
          loc: fullUrl(`/datasets/${dataset.slug}`),
          lastmod: dataset.updatedAt ? formatDate(dataset.updatedAt) : undefined,
          priority: '0.6'
        })
      }
    }
  }

  // Fetch and add applications published on this portal
  const applicationsResponse = await $fetch<{ count: number, results: Array<{ slug: string; updatedAt: string }> }>(
    baseUrl + '/data-fair/api/v1/applications',
    {
      query: {
        select: 'slug,updatedAt',
        size: 1000,
        publicationSites: `data-fair-portals:${portal._id}`
      }
    }
  )

  if (applicationsResponse?.results) {
    for (const application of applicationsResponse.results) {
      if (application.slug) {
        sitemapUrls.push({
          loc: fullUrl(`/applications/${application.slug}`),
          lastmod: application.updatedAt ? formatDate(application.updatedAt) : undefined,
          priority: '0.6'
        })
      }
    }
  }

  // Add standard pages (contact, accessibility, terms-of-service, etc.) if they exist
  const standardPages = await portalMongo.pages.find<Pick<Page, 'type' | 'configUpdatedAt'>>(
    {
      type: { $in: ['contact', 'accessibility', 'terms-of-service', 'legal-notice', 'privacy-policy', 'cookie-policy'] },
      'owner.type': portal.owner.type,
      'owner.id': portal.owner.id,
      [portal.staging ? 'requestedPortals' : 'portals']: portal._id
    },
    { projection: { type: 1, configUpdatedAt: 1 } }
  ).toArray()

  for (const page of standardPages) {
    sitemapUrls.push({
      loc: fullUrl(`/${page.type}`),
      lastmod: page.configUpdatedAt ? formatDate(page.configUpdatedAt) : undefined,
      priority: page.type === 'contact' ? '0.5' : '0.3'
    })
  }

  // Add sitemap page
  sitemapUrls.push({
    loc: fullUrl('/sitemap'),
    priority: '0.4'
  })

  // Remove duplicates (keep first occurrence with highest priority, and any known lastmod)
  const uniqueUrls = new Map<string, SitemapUrl>()
  for (const url of sitemapUrls) {
    const existing = uniqueUrls.get(url.loc)
    if (!existing) uniqueUrls.set(url.loc, url)
    else {
      const kept = parseFloat(url.priority) > parseFloat(existing.priority) ? url : existing
      uniqueUrls.set(url.loc, { ...kept, lastmod: existing.lastmod ?? url.lastmod })
    }
  }
  const finalUrls = Array.from(uniqueUrls.values())

  // Sort by priority (highest first), then by URL
  finalUrls.sort((a, b) => {
    const priorityDiff = parseFloat(b.priority) - parseFloat(a.priority)
    return priorityDiff !== 0 ? priorityDiff : a.loc.localeCompare(b.loc)
  })

  // Generate XML
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'

  for (const url of finalUrls) {
    xml += '  <url>\n'
    xml += `    <loc>${url.loc}</loc>\n`
    if (url.lastmod) {
      xml += `    <lastmod>${url.lastmod}</lastmod>\n`
    }
    xml += `    <priority>${url.priority}</priority>\n`
    xml += '  </url>\n'
  }

  xml += '</urlset>'

  // Set correct content type
  setResponseHeader(event, 'content-type', 'application/xml; charset=utf-8')

  return xml
})
