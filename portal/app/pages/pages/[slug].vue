<template>
  <layout-page :is-fluid="pageConfigFetch.data.value?.fluid">
    <!-- Error state -->
    <page-error
      v-if="pageConfigFetch.error.value"
      :status-code="pageConfigFetch.error.value.statusCode || 500"
    />

    <page-elements
      v-else-if="pageConfigFetch.data.value"
      :model-value="pageConfigFetch.data.value.elements"
    />
  </layout-page>
</template>

<script setup lang="ts">
import type { PageConfig } from '#api/types/page'

const route = useRoute()
const slug = route.params.slug as string

const { portalConfig } = usePortalStore()
const getPageImageSrc = providePageImageSrc('generic', slug)

// Les pages génériques sans groupe (type='generic', pas de config.group)
const pageConfigFetch = await useFetch<PageConfig>(`/portal/api/pages/generic/${slug}`, { watch: false })
provide('page-config', pageConfigFetch.data)

// The page answers under its former slugs and under any group: all these URLs redirect to its canonical path
const pagePath = computed(() => {
  const metadata = pageConfigFetch.data.value?.genericMetadata
  return metadata && `/pages${metadata.group ? `-${metadata.group.slug}` : ''}/${metadata.slug}`
})

await useContentPageLocation(pageConfigFetch.data, () => pagePath.value, (pageConfig) => {
  // outside of the menu: the group, linked to its root page when defined
  const group = pageConfig?.genericMetadata?.group
  return [
    ...(group?.title ? [{ title: group.title, to: group.rootPage ? `/pages/${group.rootPage}` : undefined }] : []),
    { title: pageConfig?.title || portalConfig.value.title }
  ]
})

usePageSeo({
  title: () => pageConfigFetch.data.value?.title
    ? `${pageConfigFetch.data.value.title} - ${portalConfig.value.title}`
    : portalConfig.value.title,
  description: () => pageConfigFetch.data.value?.description,
  ogImage: () => pageConfigFetch.data.value?.thumbnail ? getPageImageSrc(pageConfigFetch.data.value.thumbnail) : undefined,
  canonicalPath: pagePath.value
})

useJsonLd(() => {
  const pageConfig = pageConfigFetch.data.value
  if (!pageConfig) return []
  const url = useRequestURL().origin + pagePath.value

  return createWebPageSchema({
    id: url,
    title: pageConfig.title,
    description: pageConfig.description,
    url
  })
})
</script>
