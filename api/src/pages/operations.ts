// operations.ts — pure functions only
// must not import #mongo, #config, or store state
import type { Page, PageElement, PageConfig } from '#types/page/index.ts'
import slug from 'slugify'

export const traversePageElements = async (pageElements: PageElement[] | undefined, callback: (pageElement: PageElement) => Promise<void> | void) => {
  if (!pageElements) return
  for (const element of pageElements) {
    await callback(element)
    if (element.type === 'card') await traversePageElements(element.children, callback)
    if (element.type === 'banner') await traversePageElements(element.children, callback)
    if (element.type === 'responsive-grid') await traversePageElements(element.children, callback)

    // Catalog blocks can host arbitrary elements (incl. topics) as custom "advanced filters".
    if (element.type === 'applications-catalog') await traversePageElements(element.advancedFilters, callback)
    if (element.type === 'datasets-catalog') await traversePageElements(element.advancedFilters, callback)
    if (element.type === 'event-catalog') await traversePageElements(element.advancedFilters, callback)
    if (element.type === 'news-catalog') await traversePageElements(element.advancedFilters, callback)
    if (element.type === 'reuses-catalog') await traversePageElements(element.advancedFilters, callback)

    if (element.type === 'two-columns') {
      await traversePageElements(element.children, callback)
      await traversePageElements(element.children2, callback)
    }

    if (element.type === 'tabs') {
      for (const tab of element.tabs) {
        await traversePageElements(tab.children, callback)
      }
    }

    if (element.type === 'expansion-panels') {
      for (const tab of element.panels) {
        await traversePageElements(tab.children, callback)
      }
    }
  }
}

// a slug cut on a word boundary, so a long title still gives a readable anchor
const truncateSlug = (value: string, max = 60) => {
  if (value.length <= max) return value
  const cut = value.slice(0, max + 1)
  const lastDash = cut.lastIndexOf('-')
  return lastDash > 0 ? cut.slice(0, lastDash) : value.slice(0, max)
}

// Resolve each anchored title's slug from its table of contents label or its content (deduplicating in document order)
// and build the table of contents. The resolved slug is stored on the element (anchor._slug)
// so the rendered title and the table of contents share the same identifier.
export const resolvePageAnchors = async (pageConfig: PageConfig) => {
  const toc: NonNullable<PageConfig['_toc']> = []
  const seen = new Set<string>()
  await traversePageElements(pageConfig.elements, (element) => {
    if (element.type !== 'title' || !element.anchor) return
    if (!element.anchor.enabled) {
      delete element.anchor._slug
      return
    }
    // a sourced title keeps the slug of its dataset or application title as it was when picked
    const sourced = (element.source === 'dataset' || element.source === 'application') && element[element.source]?.id ? element.source : undefined
    const content = sourced ? element[sourced]?.title : element.content
    const label = element.anchor.label?.trim()
    const base = truncateSlug(slug.default(label || content || 'section', { lower: true, strict: true })) || 'section'
    let candidate = base
    let counter = 2
    while (seen.has(candidate)) candidate = `${base}-${counter++}`
    seen.add(candidate)
    element.anchor._slug = candidate
    if (element.anchor.inToc ?? true) {
      const entry = { id: candidate, title: label || content || candidate }
      toc.push(!label && sourced ? { ...entry, source: sourced, sourceId: element[sourced]!.id } : entry)
    }
  })
  return toc
}

const standardPaths: Partial<Record<Page['type'], string>> = {
  home: '/',
  contact: '/contact',
  accessibility: '/accessibility',
  'terms-of-service': '/terms-of-service',
  'legal-notice': '/legal-notice',
  'privacy-policy': '/privacy-policy',
  'cookie-policy': '/cookie-policy',
  datasets: '/datasets',
  applications: '/applications',
  reuses: '/reuses',
  'event-catalog': '/event',
  'news-catalog': '/news'
}

/**
 * The path of a page on a portal, the table of the menu links (portal/app/utils/nav-active.ts
 * resolveMenuLink), for the published slug (and group).
 */
export const pagePath = (page: Page): string => {
  const config = page.config
  switch (page.type) {
    case 'event': return `/event/${config.eventMetadata?.slug}`
    case 'news': return `/news/${config.newsMetadata?.slug}`
    case 'generic': {
      const group = config.genericMetadata?.group
      return `/pages${group ? `-${group.slug}` : ''}/${config.genericMetadata?.slug}`
    }
    default: return standardPaths[page.type] ?? '/'
  }
}

export const metadataSlug = (type: Page['type'], config?: PageConfig) => {
  if (type === 'generic') return config?.genericMetadata?.slug
  if (type === 'news') return config?.newsMetadata?.slug
  if (type === 'event') return config?.eventMetadata?.slug
}

/** The previous slugs of a page whose published config changes, undefined when its slug stays */
export const nextPreviousSlugs = (page: Pick<Page, 'type' | 'config' | 'previousSlugs'>, newConfig: PageConfig): string[] | undefined => {
  const oldSlug = metadataSlug(page.type, page.config)
  const newSlug = metadataSlug(page.type, newConfig)
  if (!oldSlug || !newSlug || oldSlug === newSlug) return
  return [...new Set([...(page.previousSlugs ?? []), oldSlug])].filter(s => s !== newSlug)
}
