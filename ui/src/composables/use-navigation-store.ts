import type { MenuItem } from '#api/types/portal/index.ts'
import type { SimpleLinkItem, LinkItem } from '#api/types/common-links/index.ts'
import { annotateLinks as annotateHtmlLinks, linkRel } from '../../../shared/markdown/link-rel.ts'

const isExternalLink = (link: SimpleLinkItem | MenuItem): boolean => {
  if (link.type === 'external') return !link.href?.startsWith('/')
  return false
}

const resolveLinkTitle = (link: LinkItem | MenuItem, locale: string): string => {
  const lang = (locale !== 'en' && locale !== 'fr') ? 'en' : locale

  if (!link) return ''
  if (link.title) return link.title
  switch (link.type) {
    case 'standard': {
      switch (link.subtype) {
        case 'home': return i18n[lang]['homePage']
        case 'contact': return i18n[lang]['contactPage']
        case 'accessibility': return i18n[lang]['accessibilityPage']
        case 'terms-of-service': return i18n[lang]['termsOfServicePage']
        case 'legal-notice': return i18n[lang]['legalNoticePage']
        case 'privacy-policy': return i18n[lang]['privacyPolicyPage']
        case 'cookie-policy': return i18n[lang]['cookiePolicyPage']
        case 'datasets': return i18n[lang]['datasetsPage']
        case 'applications': return i18n[lang]['applicationsPage']
        case 'news-catalog': return i18n[lang]['newsPage']
        case 'event-catalog': return i18n[lang]['eventPage']
        case 'reuses': return i18n[lang]['reusesPage']
        case 'sitemap': return i18n[lang]['sitemapPage']
        case 'catalog-api-doc': return i18n[lang]['catalogApiDocPage']
        default: return i18n[lang]['standardPage']
      }
    }
    case 'event': return link.pageRef?.title
    case 'news': return link.pageRef?.title
    case 'generic': return link.pageRef?.title
    case 'external': return link.title
    default: return i18n[lang]['link']
  }
}

export const useNavigationStore = () => {
  const { locale } = useI18n({ useScope: 'global' })
  return {
    breadcrumbs: ref([{ title: 'Page libre', to: '/my-page' }]),
    setBreadcrumbs: () => { },
    showTopBreadcrumbs: ref(false),
    showBottomBreadcrumbs: ref(false),
    clearBreadcrumbs: () => { },
    setActivePageGroup: () => { },
    activePageGroupRootPath: ref<string | undefined>(undefined),
    activePageGroupId: ref<string | undefined>(undefined),
    returnLink: ref<{ path: string, title: string } | undefined>(undefined),
    parentPageQuery: ref({}),
    isMenuItemActive: (_item: any, _currentPath: string, _groupId?: string): boolean => false,
    isExternalLink,
    resolveLink: (_link: any) => undefined,
    resolveLinkTitle,
    // the preview does not know the portal's host, so no rel "external"
    linkRel: (href?: string, target?: boolean) => linkRel(href, target),
    annotateLinks: (html?: string) => html && annotateHtmlLinks(html, undefined, i18n[locale.value === 'fr' ? 'fr' : 'en'].newWindow),
    drawer: ref(false),
    personalDrawer: ref(false),
    isIframe: ref(false),
    scrolled: ref(false),
    // Preview keeps the app bar fully shown, so the offset stays the full header + navigation bar height.
    appBarActive: ref(true),
    appBarBottom: ref(192),
    anchorTop: ref(224),
    updateAnchorMargins: () => { }
  }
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
    newsPage: 'News',
    eventPage: 'Events',
    reusesPage: 'Reuses',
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
    newsPage: 'Actualités',
    eventPage: 'Événements',
    reusesPage: 'Réutilisations',
    sitemapPage: 'Plan du site',
    catalogApiDocPage: "Documentation d'API",
    standardPage: 'Page standard',
    link: 'Lien',
    newWindow: 'Nouvelle fenêtre'
  }
}
