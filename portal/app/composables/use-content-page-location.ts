import type { Ref } from 'vue'
import type { PageConfig } from '#api/types/page'
import type { SimpleLinkItem } from '#api/types/common-links'
import type { VBreadcrumbs } from 'vuetify/components'
import { findMenuTrail, groupRootPath, menuTrailBreadcrumbs } from '../utils/nav-active'

type BreadcrumbItem = NonNullable<VBreadcrumbs['$props']['items']>[number]
type FetchedPage = PageConfig & { _id?: string }

// a non canonical path answers 301; the breadcrumb comes from the menu, else from `fallback`
export const useContentPageLocation = async (
  page: Ref<FetchedPage | null | undefined>,
  canonicalPath: () => string | undefined,
  fallback: (page: FetchedPage | null | undefined) => (SimpleLinkItem | BreadcrumbItem)[]
) => {
  const route = useRoute()
  const { portalConfig } = usePortalStore()
  const { setBreadcrumbs, setShowBreadcrumbs, setActivePageGroup } = useNavigationStore()

  const path = canonicalPath()
  if (page.value && path && decodeURI(route.path) !== path) {
    await navigateTo({ path, query: route.query, hash: route.hash }, { redirectCode: 301, replace: true })
  }

  watch(page, (pageConfig) => {
    const target = canonicalPath()
    const trail = pageConfig && target ? findMenuTrail(portalConfig.value.menu.children, { pageId: pageConfig._id, path: target, groupId: pageConfig.genericMetadata?.group?._id }) : undefined
    const current = { title: pageConfig?.title || portalConfig.value.title }
    setBreadcrumbs(trail ? [...menuTrailBreadcrumbs(trail), current] : fallback(pageConfig))
    setShowBreadcrumbs(pageConfig?.showBreadcrumbs)
    // the menu lights its own entry up, a page outside of it lights the tab of its group's root page
    const group = pageConfig?.genericMetadata?.group
    setActivePageGroup(group && { _id: group._id, rootPath: trail ? undefined : groupRootPath(portalConfig.value.menu.children, group) })
  }, { immediate: true })
}
