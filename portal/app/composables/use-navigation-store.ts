import type { VBreadcrumbs } from 'vuetify/components'
import type { MenuItem } from '#api/types/portal/index.ts'
import type { SimpleLinkItem, LinkItem } from '#api/types/common-links/index.ts'
import { resolveMenuLink as resolveLink, isMenuItemActive } from '../utils/nav-active'
import { nextOrigin, parentPageOf, type ResourceOrigin } from '../utils/resource-origin'
import { annotateLinks as annotateHtmlLinks, linkRel as baseLinkRel } from '../../../shared/markdown/link-rel.ts'

type BreadcrumbItem = BreadcrumbItems[number]
type BreadcrumbItems = NonNullable<VBreadcrumbs['$props']['items']>

type NavigationStoreOptions = { isIframe: Ref<boolean> }
export type NavigationStore = ReturnType<typeof createNavigationStore>
const navigationStoreKey = Symbol('navigation-store')
// Keep in sync with layout-app-bar's scroll-threshold
const appBarScrollThreshold = 150
// Space between the app bar and a title reached through its anchor
const anchorGap = 32

const createNavigationStore = (options: NavigationStoreOptions) => {
  const { $portal, $i18n } = useNuxtApp()
  const _breadcrumbs = ref<BreadcrumbItems>([])
  const drawer = ref(false) // Simple boolean shared between navigations components
  const personalDrawer = ref(true) // Simple boolean shared between personal navigations components
  const isIframe = options.isIframe
  const showBreadcrumbsOverride = ref<boolean | undefined>(undefined) // Store if page config overrides portal breadcrumb visibility
  const _activePageGroupRootPath = ref<string | undefined>(undefined) // Root-page path of the current page's group, used to light up its nav tab
  const _activePageGroupId = ref<string | undefined>(undefined) // Group of the current page, lights up the tab of a « pages of a group » entry
  // « Back to <origin> » of a resource page, set on the client only
  const returnLink = ref<ResourceOrigin | undefined>(undefined)

  // Scrolled past the app bar threshold (mirrors layout-app-bar's
  // scroll-threshold). Drives the app bar transparency and the drawer offset.
  const scrolled = ref(false)
  if (import.meta.client) {
    const onScroll = () => { scrolled.value = window.scrollY > appBarScrollThreshold }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScopeDispose(() => window.removeEventListener('scroll', onScroll))
  }

  // Whether the app bar currently shows its full height. Bound to VAppBar's
  // model value (layout-app-bar), so it mirrors Vuetify's own scroll state: the
  // header re-appears when scrolling up, not merely below a scroll threshold.
  const appBarActive = ref(true)

  // Y offset (px) where the navigation bar ends — where app-positioned children
  // (TOC drawer/FAB, navigation drawer) should start. Vuetify collapses
  // --v-layout-top to 0 when the header hides even though the nav bar stays
  // visible, so we derive the offset ourselves.
  const route = useRoute()
  // App bar height when fully shown and once hidden on scroll (same rules as layout-app-bar's scroll-behavior):
  // the navigation bar stays pinned with `hide`, everything slides away with `fully-hide`.
  const appBarHeights = computed(() => {
    if (isIframe.value) return { full: 0, collapsed: 0 }
    const isHome = route.path === '/'
    const config = $portal.config
    const header = (isHome && config.headerHomeActive) ? { ...config.header, ...config.headerHome } : config.header
    const navBar = (isHome && config.navBarHomeActive) ? { ...config.navBar, ...config.navBarHome } : config.navBar
    const showHeader = header.show ?? true
    const full = (showHeader ? 128 : 0) + 64
    if (!showHeader || header.keepOnScroll) return { full, collapsed: full }
    return { full, collapsed: navBar.keepOnScroll ? 64 : 0 }
  })
  const appBarBottom = computed(() => appBarActive.value ? appBarHeights.value.full : appBarHeights.value.collapsed)
  // Y offset (px) where a title reached through its anchor stops
  const anchorTop = computed(() => appBarBottom.value + anchorGap)

  // Gives each anchored title the scroll-margin-top matching the app bar it will have once scrolled to:
  // VAppBar stays fully shown above its scroll threshold and shows again while scrolling up.
  // Router hash scrolls, native fragment links and scrollIntoView all read this margin.
  const updateAnchorMargins = () => {
    const { full, collapsed } = appBarHeights.value
    for (const el of document.querySelectorAll<HTMLElement>('.page-title--anchored')) {
      const top = el.getBoundingClientRect().top + window.scrollY
      const shown = top - collapsed - anchorGap < Math.max(appBarScrollThreshold, window.scrollY)
      // the root scroll-padding-top already keeps a full app bar above: the margin is what remains (negative once the bar collapses)
      el.style.setProperty('--toc-scroll-offset', `${(shown ? full : collapsed) + anchorGap - full}px`)
    }
  }
  if (import.meta.client) {
    // keyboard focus scrolls keep the focused element below the app bar, which shows fully again on Shift+Tab (WCAG 2.4.11)
    watchEffect(() => { document.documentElement.style.scrollPaddingTop = `${appBarHeights.value.full}px` })
    window.addEventListener('scroll', updateAnchorMargins, { passive: true })
    onScopeDispose(() => window.removeEventListener('scroll', updateAnchorMargins))
    useNuxtApp().hook('page:finish', updateAnchorMargins)
  }

  // Emit BreadcrumbList JSON-LD from resolved breadcrumbs (SSR only)
  if (import.meta.server) {
    const origin = useRequestURL().origin
    const router = useRouter()
    const breadcrumbJsonLd = computed(() => {
      if (!_breadcrumbs.value.length) return undefined
      const homeLabel = ($portal.config.breadcrumb.showHome ?? true)
        ? ($portal.config.breadcrumb.homeLabel || i18n[$i18n.locale.value as 'fr' | 'en'].homePage)
        : undefined

      const items: Array<{ name: string; url: string }> = []
      if (homeLabel) items.push({ name: homeLabel, url: origin })

      for (const item of _breadcrumbs.value) {
        if (typeof item === 'string') {
          items.push({ name: item, url: origin })
        } else if (!item.disabled) {
          const title = item.title || ''
          let path: string
          if (item.to) path = typeof item.to === 'string' ? item.to : router.resolve(item.to).href
          else path = item.href || ''
          if (!path) continue
          const url = path.startsWith('http') ? path : `${origin}${path}`
          items.push({ name: title, url })
        }
      }
      // Escape </script sequences to prevent the JSON-LD from breaking out of the script tag
      return JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: items.map((entry, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: entry.name,
          item: entry.url
        }))
      }).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')
    })

    useHead({
      script: computed(() => breadcrumbJsonLd.value
        ? [{ type: 'application/ld+json', innerHTML: breadcrumbJsonLd.value, key: 'breadcrumb-jsonld' }]
        : [])
    })
  }

  // Remove JSON-LD scripts on client-side navigation to prevent unsynced content
  if (import.meta.client) {
    const router = useRouter()
    // the origin of a resource page lives in its history entry: vue-router keeps extra keys of history.state
    const entryOrigin = (): ResourceOrigin | null | undefined => history.state?.resourceOrigin
    const setEntryOrigin = (origin: ResourceOrigin | null) => history.replaceState({ ...history.state, resourceOrigin: origin }, '')
    // only a new entry has no key: an entry reached by back/forward keeps the origin it got first
    if (entryOrigin() === undefined) setEntryOrigin(null)
    let left: { origin: ResourceOrigin | null, title?: string } = { origin: null }
    router.beforeEach((to, from) => {
      document.querySelectorAll('script[type="application/ld+json"]').forEach(el => el.remove())
      // Reset the active group so a stale root page can't light up a tab on the next
      // route; group pages re-set it once their config is fetched.
      _activePageGroupRootPath.value = undefined
      _activePageGroupId.value = undefined
      // a page hiding its breadcrumb (home, 404) must not hide the next one's
      if (to.path !== from.path) showBreadcrumbsOverride.value = undefined
      // the page left is still rendered: its breadcrumb ends with its title
      const last = _breadcrumbs.value.at(-1)
      left = { origin: entryOrigin() ?? null, title: typeof last === 'object' ? last.title : last }
    })
    router.afterEach((to, from, failure) => {
      if (failure) return
      if (entryOrigin() === undefined) setEntryOrigin(nextOrigin(to.fullPath, from.fullPath, left.origin, left.title))
      // the first navigation is the hydration: the link waits for the mount
      if (from.matched.length) returnLink.value = entryOrigin() ?? undefined
    })
    onMounted(() => { returnLink.value = entryOrigin() ?? undefined })
  }

  // the content page to come back to, carried by the links to a full view: it survives a share or a new tab
  const parentPageQuery = computed(() => {
    const parentPage = parentPageOf(route.path, returnLink.value)
    return parentPage ? { parentPage: parentPage.path } : {}
  })

  const setBreadcrumbs = (breadcrumbInputs: (SimpleLinkItem | BreadcrumbItem)[]) => {
    const { $i18n } = useNuxtApp()
    const locale = $i18n.locale.value as 'fr' | 'en'
    _breadcrumbs.value = breadcrumbInputs.map(input => {
      // If it's already a breadcrumb item (has title property and no type property), return as is
      if (typeof input === 'object' && 'title' in input && !('type' in input)) {
        return input as BreadcrumbItem
      }

      // Otherwise, it's a LinkItem, resolve it
      const linkItem = input as LinkItem
      const title = resolveLinkTitle(linkItem, locale)
      const resolvedLink = resolveLink(linkItem)

      const breadcrumbItem: BreadcrumbItem = { title }

      // Use 'to' for internal links, 'href' for external
      if (linkItem.type === 'external' && isExternalLink(linkItem)) breadcrumbItem.href = resolvedLink
      else if (resolvedLink) breadcrumbItem.to = resolvedLink
      else breadcrumbItem.disabled = true

      return breadcrumbItem
    })
  }

  const clearBreadcrumbs = () => { _breadcrumbs.value = [] }

  /**
   * Record the group of the page currently displayed so the nav bar can highlight
   * the tab pointing at the group's root page. Mirrors the breadcrumb, which derives
   * the parent from the page's real group rather than from URL string matching.
   */
  const setActivePageGroup = (group?: { _id?: string, rootPath?: string }) => {
    _activePageGroupId.value = group?._id
    _activePageGroupRootPath.value = group?.rootPath
  }

  /** Allow to override breadcrumb visibility per page */
  const setShowBreadcrumbs = (value?: boolean) => { showBreadcrumbsOverride.value = value }

  /** Determine if breadcrumbs should be shown at a given place, always false for home page */
  const showBreadcrumbs = (place: 'top' | 'bottom') => {
    if (showBreadcrumbsOverride.value === false || isIframe.value) return false
    const pos = $portal.config.breadcrumb.position
    if (pos === 'both') return true
    return place === 'top' ? pos === 'below-nav' : pos === 'above-footer'
  }
  const showTopBreadcrumbs = computed(() => showBreadcrumbs('top'))
  const showBottomBreadcrumbs = computed(() => showBreadcrumbs('bottom'))

  // rel "external" compares with the portal's host, the "new window" title follows the visitor's language
  const host = useRequestURL().hostname
  const linkRel = (href?: string, target?: boolean) => baseLinkRel(href, target, host)
  const annotateLinks = (html?: string) => html && annotateHtmlLinks(html, host, i18n[$i18n.locale.value as 'fr' | 'en'].newWindow)

  /** Check if a link is external (not internal and not starting with /) */
  const isExternalLink = (link: SimpleLinkItem | MenuItem): boolean => {
    if (link.type === 'external') return !link.href?.startsWith('/')
    return false
  }

  const resolveLinkTitle = (link: LinkItem | MenuItem, locale: 'fr' | 'en'): string => {
    if (link.title) return link.title
    switch (link.type) {
      case 'standard': {
        switch (link.subtype) {
          case 'home': return i18n[locale]['homePage']
          case 'contact': return i18n[locale]['contactPage']
          case 'accessibility': return i18n[locale]['accessibilityPage']
          case 'terms-of-service': return i18n[locale]['termsOfServicePage']
          case 'legal-notice': return i18n[locale]['legalNoticePage']
          case 'privacy-policy': return i18n[locale]['privacyPolicyPage']
          case 'cookie-policy': return i18n[locale]['cookiePolicyPage']
          case 'datasets': return i18n[locale]['datasetsPage']
          case 'applications': return i18n[locale]['applicationsPage']
          case 'reuses': return i18n[locale]['reusesPage']
          case 'event-catalog': return i18n[locale]['eventPage']
          case 'news-catalog': return i18n[locale]['newsPage']
          case 'sitemap': return i18n[locale]['sitemapPage']
          case 'catalog-api-doc': return i18n[locale]['catalogApiDocPage']
          default: return i18n[locale]['standardPage']
        }
      }
      case 'event': return link.pageRef.title
      case 'news': return link.pageRef.title
      case 'generic': return link.pageRef.title
      case 'external': return link.title
      default: return i18n[locale]['link']
    }
  }

  return {
    breadcrumbs: _breadcrumbs,
    setBreadcrumbs,
    clearBreadcrumbs,
    setActivePageGroup,
    activePageGroupRootPath: _activePageGroupRootPath,
    activePageGroupId: _activePageGroupId,
    returnLink,
    parentPageQuery,
    isMenuItemActive,
    isExternalLink,
    resolveLink,
    resolveLinkTitle,
    linkRel,
    annotateLinks,
    drawer,
    personalDrawer,
    showTopBreadcrumbs,
    showBottomBreadcrumbs,
    setShowBreadcrumbs,
    isIframe,
    scrolled,
    appBarActive,
    appBarBottom,
    anchorTop,
    updateAnchorMargins
  }
}

export const provideNavigationStore = (options: NavigationStoreOptions) => {
  const store = createNavigationStore(options)
  provide(navigationStoreKey, store)
  return store
}

export const useNavigationStore = () => {
  const store = inject(navigationStoreKey) as NavigationStore | undefined
  if (!store) throw new Error('breadcrumbs store was not initialized')
  return store
}

const i18n = {
  en: {
    homePage: 'Home',
    contactPage: 'Contact',
    accessibilityPage: 'Accessibility',
    termsOfServicePage: 'Terms of Service',
    legalNoticePage: 'Legal Notice',
    privacyPolicyPage: 'Privacy Policy',
    cookiePolicyPage: 'Cookie Policy',
    datasetsPage: 'Datasets',
    applicationsPage: 'Applications',
    reusesPage: 'Reuses',
    newsPage: 'News',
    eventPage: 'Events',
    sitemapPage: 'Sitemap',
    catalogApiDocPage: 'API Documentation',
    standardPage: 'Standard Page',
    link: 'Link',
    newWindow: 'New window'
  },
  fr: {
    homePage: 'Accueil',
    contactPage: 'Contact',
    accessibilityPage: 'Accessibilité',
    termsOfServicePage: "Conditions générales d'utilisation",
    legalNoticePage: 'Mentions légales',
    privacyPolicyPage: 'Politique de confidentialité',
    cookiePolicyPage: 'Politique de cookies',
    datasetsPage: 'Catalogue de données',
    applicationsPage: 'Catalogue de visualisations',
    reusesPage: 'Réutilisations',
    newsPage: 'Actualités',
    eventPage: 'Événements',
    sitemapPage: 'Plan du site',
    catalogApiDocPage: "Documentation d'API",
    standardPage: 'Page standard',
    link: 'Lien',
    newWindow: 'Nouvelle fenêtre'
  }
}
