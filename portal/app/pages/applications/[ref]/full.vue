<template>
  <h1 class="d-sr-only">
    {{ `${applicationFetch.data.value?.title || t('application')} - ${t('fullscreen')}` }}
  </h1>

  <d-frame-wrapper
    :iframe-title="`${t('application')} - ${applicationFetch.data.value?.title} - ${t('fullscreen')}`"
    :src="`/data-fair/app/${$route.params.ref}?d-frame=true&primary=${encodeURIComponent($vuetify.theme.current.colors.primary as string)}`"
    class="fill-height"
    resize="no"
    sync-params
  />
</template>

<i18n lang="yaml">
  en:
    application: Application
    fullscreen: Fullscreen
  fr:
    application: Visualisation
    fullscreen: Plein écran
</i18n>

<script setup lang="ts">
import type { LinkItem } from '#api/types/portal'
import type { VBreadcrumbs } from 'vuetify/components'
import { contentPageOf } from '~/utils/resource-origin'

type BreadcrumbItem = NonNullable<VBreadcrumbs['$props']['items']>[number]

definePageMeta({ layout: 'full' })

const { t } = useI18n()
const route = useRoute()
const { setBreadcrumbs, returnLink } = useNavigationStore()
const { portalConfig } = usePortalStore()
const getPortalImageSrc = usePortalImageSrc()

const standardPagesFetch = await useFetch<Record<string, boolean>>('/portal/api/pages/standard-exists', { watch: false })
const applicationsCatalogExists = computed(() => standardPagesFetch.data.value?.applications || false)

const applicationFetch = await useLocalFetch<{
  title: string
  summary?: string
  description?: string
  image?: string
  href: string
  updatedAt: string
  topics: { id: string; title: string; color: string }[]
}>(`/data-fair/api/v1/applications/${route.params.ref}`)

const thumbnailUrl = computed(() => {
  const cardConfig = portalConfig.value.applications.card
  const application = applicationFetch.data.value
  if (!(cardConfig.thumbnail?.show ?? true) || !application) return undefined
  if (application.image) return application.image
  if (cardConfig.thumbnail?.useTopic && application.topics?.[0]?.id) {
    const topicConfig = portalConfig.value.topics?.find((t) => t.id === application!.topics[0]!.id)
    if (topicConfig?.thumbnail) return getPortalImageSrc(topicConfig.thumbnail, false)
  }
  return `${application.href}/capture?updatedAt=${application.updatedAt}`
})

// opened by a shared link or in a new tab: the url tells the parent page, its title comes from the portal
const parentPage = returnLink.value ? undefined : contentPageOf(route.query.parentPage)
const parentPageFetch = parentPage && await useFetch<{ title?: string }>(`/portal/api/pages/${parentPage.type}/${parentPage.slug}`, { watch: false, pick: ['title'] })

const stopBreadcrumbs = watch([applicationFetch.data, applicationsCatalogExists, returnLink], () => {
  const items: (LinkItem | BreadcrumbItem)[] = []
  // the page the application was opened from takes the place of the catalog
  if (returnLink.value) items.push({ title: returnLink.value.title, to: returnLink.value.path })
  else if (parentPage && parentPageFetch?.data.value?.title) items.push({ title: parentPageFetch.data.value.title, to: parentPage.path })
  else if (applicationsCatalogExists.value) items.push({ type: 'standard', subtype: 'applications' })
  items.push({ title: applicationFetch.data.value?.title || t('application') })
  setBreadcrumbs(items)
}, { immediate: true })
// returnLink changes while this page is still rendered: it must not overwrite the next page's breadcrumb
onBeforeRouteLeave(() => stopBreadcrumbs())

usePageSeo({
  title: () => applicationFetch.data.value?.title || t('application'),
  description: () => applicationFetch.data.value?.summary,
  ogImage: () => thumbnailUrl.value,
  noindex: true
})

onMounted(() => window.parent.postMessage(['df-child', 'reinit-height'], '*'))
</script>
