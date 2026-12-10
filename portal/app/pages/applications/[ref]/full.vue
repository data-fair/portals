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

type BreadcrumbItem = NonNullable<VBreadcrumbs['$props']['items']>[number]

definePageMeta({ layout: 'full' })

const { t } = useI18n()
const route = useRoute()
const { setBreadcrumbs } = useNavigationStore()
const { portal, portalConfig } = usePortalStore()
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
  publicationSites?: string[]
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

watch([applicationFetch.data, applicationsCatalogExists], () => {
  const application = applicationFetch.data.value
  const title = application?.title || t('application')
  const items: (LinkItem | BreadcrumbItem)[] = []
  if (applicationsCatalogExists.value) { items.push({ type: 'standard', subtype: 'applications' }) }
  // the application page answers for any application, but is only linked when it is published here
  const published = application?.publicationSites?.includes('data-fair-portals:' + portal.value._id)
  items.push(published ? { title, to: { path: '/applications/' + route.params.ref, query: route.query } } : { title })
  items.push({ title: t('fullscreen') })
  setBreadcrumbs(items)
}, { immediate: true })

usePageSeo({
  title: () => applicationFetch.data.value?.title || t('application'),
  description: () => applicationFetch.data.value?.summary,
  ogImage: () => thumbnailUrl.value,
  noindex: true
})

onMounted(() => window.parent.postMessage(['df-child', 'reinit-height'], '*'))
</script>
