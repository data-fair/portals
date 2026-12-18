<template>
  <!-- Title and link -->
  <div class="d-flex align-center">
    <page-element-title
      :element="{
        type: 'title',
        content: reuseConfig.title,
        titleTag: mainTitleTag,
        titleSize: 'h4',
        line: portalConfig.reuses.page.titleStyle
      }"
      class="my-0"
    />
    <v-spacer />
    <nav-link
      v-if="!preview && reuseConfig.link"
      :link="{
        type: 'external',
        target: true,
        href: reuseConfig.link,
        title: t('visitLink'),
        icon: { custom: mdiArrowTopRight }
      }"
      :config="portalConfig.navLinksConfig"
    />
    <nav-link
      v-if="!preview && editHref"
      :link="{
        type: 'external',
        target: true,
        href: editHref,
        title: t('edit'),
        icon: { custom: mdiPencil }
      }"
      :config="portalConfig.navLinksConfig"
      class="ml-2"
    />
  </div>

  <!-- Author -->
  <p
    v-if="reuseConfig.author"
    class="text-title-medium mb-4"
  >
    {{ t('publishedBy', { author: reuseConfig.author }) }}
  </p>

  <!-- Description (rendered markdown) -->
  <div
    v-if="reuseConfig._descriptionHtml"
    class="markdown-content mb-6"
    v-html="/*eslint-disable-line vue/no-v-html*/annotateLinks(reuseConfig._descriptionHtml)"
  />

  <!-- Visualisation proposed with the reuse (the portal's own copy of it) -->
  <d-frame-wrapper
    v-if="applicationId"
    :iframe-title="reuseConfig.title"
    :src="`/data-fair/app/${applicationId}?d-frame=true&primary=${encodeURIComponent($vuetify.theme.current.colors.primary as string)}`"
    class="mb-6"
    aspect-ratio
    sync-params
  />

  <!-- Image -->
  <div
    v-if="(portalConfig.reuses.page.showImage ?? true) && reuseConfig.image"
    aria-hidden="true"
    class="mb-4"
  >
    <v-img
      :src="getReuseImageSrc(reuseConfig.image)"
      max-height="400"
      alt=""
    />
  </div>

  <!-- Datasets -->
  <template v-if="(portalConfig.reuses.page.datasets?.display ?? 'card') === 'card' && datasets.length">
    <page-element-title
      :element="{
        type: 'title',
        content: t('datasetsUsed', datasets.length),
        titleTag: sectionTitleTag,
        titleSize: 'h5',
        line: portalConfig.reuses.page.titleStyle
      }"
    />
    <v-row class="d-flex align-stretch">
      <v-col
        v-for="dataset in datasets"
        :key="dataset.id"
        :md="12 / (portalConfig.reuses.page.datasets?.columns || 2)"
        cols="12"
      >
        <dataset-card
          :dataset="dataset"
          :card-config="datasetCardConfig"
          is-portal-config
        />
      </v-col>
    </v-row>
  </template>

  <!-- Back to reuses link -->
  <v-row
    v-if="reusesCatalogExists"
    class="my-4 justify-center"
  >
    <nav-link
      :link="{
        type: 'standard',
        subtype: 'reuses',
        title: t('backToReuses'),
        icon: { custom: mdiChevronLeft }
      }"
      :config="portalConfig.navLinksConfig"
    />
  </v-row>
</template>

<i18n lang="yaml">
  en:
    backToReuses: Go to reuses catalog
    visitLink: View reuse
    edit: Edit
    publishedBy: Published by {author}
    datasetsUsed: Dataset used | Datasets used
  fr:
    backToReuses: Aller au catalogue de réutilisations
    visitLink: Voir la réutilisation
    edit: Éditer
    publishedBy: Publié par {author}
    datasetsUsed: Jeu de données utilisé | Jeux de données utilisés
</i18n>

<script setup lang="ts">
import type { Dataset } from '#api/types/index.ts'
import type { HeadingTag } from '#api/types/page-elements/index.ts'
import type { ReuseConfig } from '#api/types/reuse-config'
import type { ImageRef } from '#api/types/image-ref/index.ts'
import { mdiChevronLeft, mdiArrowTopRight, mdiPencil } from '@mdi/js'
import { withQuery } from 'ufo'

const { reuseConfig, slug, reusesCatalogExists, editHref, applicationId } = defineProps<{
  reuseConfig: ReuseConfig
  slug: string
  applicationId?: string
  reusesCatalogExists?: boolean
  editHref?: string
}>()

const { t } = useI18n()
const { portal, portalConfig, preview } = usePortalStore()
const { annotateLinks } = useNavigationStore()
const headerHasTitle = computed(() => !!((portalConfig.value.header?.show ?? true) && (portalConfig.value.header?.showTitle ?? true)))
const mainTitleTag = computed<HeadingTag>(() => headerHasTitle.value ? 'h2' : 'h1')
const sectionTitleTag = computed<HeadingTag>(() => headerHasTitle.value ? 'h3' : 'h2')

const getReuseImageSrc = (imageRef: ImageRef, mobile?: boolean) => {
  let id = imageRef._id
  if (preview) return `/portals-manager/api/images/${id}/data`
  if (mobile && imageRef.mobileAlt) id += '-mobile'
  return `/portal/api/reuses/${slug}/images/${id}`
}

const datasetCardConfig = computed(() => {
  const pageConfig = portalConfig.value.reuses.page.datasets
  if (!pageConfig || pageConfig.useGlobalCard !== false) {
    return portalConfig.value.datasets.card
  }
  return { ...portalConfig.value.datasets.card, ...pageConfig.card }
})

const datasetsUrl = computed(() => {
  if (!reuseConfig?.datasets?.length) return ''
  return withQuery('/data-fair/api/v1/datasets', {
    select: 'id,slug,title,summary,description,updatedAt,dataUpdatedAt,modified,extras,bbox,topics,keywords,image,isMetaOnly,owner,completeness,-userPermissions',
    size: 100,
    html: 'vuetify',
    ids: reuseConfig?.datasets?.map(d => d.id).join(','),
    publicationSites: preview ? undefined : 'data-fair-portals:' + portal.value._id
  })
})

const fetch = preview ? useFetch<{ count: number, results: Dataset[] }> : useLocalFetch<{ count: number, results: Dataset[] }>
const datasetsFetch = fetch(datasetsUrl)
const datasets = computed(() => datasetsFetch.data.value?.results || [])

</script>
