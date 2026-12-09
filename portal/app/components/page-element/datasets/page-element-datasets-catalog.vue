<template>
  <content-unavailable v-if="unavailable" />
  <catalog-layout
    v-else
    :element="element"
    :context="context"
    :count-label="t('datasetsCount', { count: itemsCount })"
    :displayed-items="displayedItems"
    :loading="loading"
    :current-page="currentPage"
    :total-pages="totalPages"
    :items-count="itemsCount"
    :sort="sort"
    :order="order"
    :sort-items="sortItems"
    catalog-type="datasets"
    @go-to-page="goToPage"
    @load-more="loadMore(element.pagination?.position)"
    @update:sort="(v) => sort = v"
    @update:order="(v) => order = v"
  >
    <template #count-extra>
      <v-btn
        v-if="(element.showApiButton ?? true) && !$vuetify.display.smAndDown"
        :icon="mdiCog"
        :title="t('catalogApiDoc')"
        to="/catalog-api-doc"
        density="comfortable"
        variant="text"
        class="ml-2"
      />
    </template>
    <template #item-card="{ item }">
      <dataset-card
        :dataset="item"
        :card-config="portalConfig.datasets.card"
        is-portal-config
      />
    </template>
    <template #page-elements="slotProps">
      <slot
        name="page-elements"
        v-bind="slotProps"
      />
    </template>
  </catalog-layout>
</template>

<i18n lang="yaml">
  en:
    catalogApiDoc: Catalog API Documentation
    datasetsCount: 'No dataset | {count} dataset | {count} datasets'
    sort:
      createdAt: Creation date
      modified: Update date
      title: Alphabetical order
      owner: Owner

  fr:
    catalogApiDoc: Documentation de l'API du catalogue
    datasetsCount: 'Aucun jeu de données | {count} jeu de données | {count} jeux de données'
    sort:
      createdAt: Date de création
      modified: Date de mise à jour
      title: Ordre alphabétique
      owner: Propriétaire
</i18n>

<script setup lang="ts">
import type { Dataset } from '#api/types/index.ts'
import type { DatasetsCatalogElement } from '#api/types/page'
import { mdiCog } from '@mdi/js'

type DatasetResult = Omit<Dataset, 'userPermissions'>

type DatasetFilters = {
  search: ReturnType<typeof useStringSearchParam>
  concepts: ReturnType<typeof useStringsArraySearchParam>
  topics: ReturnType<typeof useStringsArraySearchParam>
  keywords: ReturnType<typeof useStringsArraySearchParam>
  owners: ReturnType<typeof useStringsArraySearchParam>
  availability: ReturnType<typeof useStringSearchParam>
  ids: ReturnType<typeof useStringsArraySearchParam>
}

const { element, context } = defineProps<{
  element: DatasetsCatalogElement
  context?: { isRoot: boolean, index: number, parentLength: number }
}>()
const { portal, portalConfig } = usePortalStore()
const { t } = useI18n()
provideCatalogStaticFilters('datasets', () => element.staticFilters)

const {
  displayedItems, itemsCount, loading, currentPage, totalPages,
  sort, order, goToPage, loadMore, unavailable
} = useCatalog<DatasetResult, DatasetFilters>(element, {
  endpoint: '/data-fair/api/v1/datasets',
  defaultSortFallback: 'createdAt:-1',
  analyticsCategory: 'datasets',
  filterDefs: () => ({
    search: useStringSearchParam('q'),
    concepts: useStringsArraySearchParam('concepts'),
    topics: useStringsArraySearchParam('topics'),
    keywords: useStringsArraySearchParam('keywords'),
    owners: useStringsArraySearchParam('owner'),
    availability: useStringSearchParam('availability'),
    ids: useStringsArraySearchParam('ids')
  }),
  buildQuery: (filters, sortValue, page, pageSize) => {
    const query: Record<string, string | number> = {
      select: 'id,slug,title,summary,dataUpdatedAt,updatedAt,modified,extras,bbox,topics,keywords,image,isMetaOnly,owner,completeness,-userPermissions',
      publicationSites: 'data-fair-portals:' + portal.value._id,
      truncate: 250,
      size: pageSize,
      page
    }
    const staticFilters = element.staticFilters
    const concepts = staticFilterParam(filters.concepts.value, staticFilters?.includedConcepts)
    const topics = staticFilterParam(filters.topics.value, staticFilters?.includedTopics)
    const keywords = staticFilterParam(filters.keywords.value, staticFilters?.includedKeywords)
    const owner = staticFilterParam(filters.owners.value, staticFilters?.includedOwners, staticFilters?.excludedOwners)
    if (filters.search.value) query.q = filters.search.value
    if (concepts) query.concepts = concepts
    if (topics) query.topics = topics
    if (keywords) query.keywords = keywords
    if (owner) query.owner = owner
    if (filters.availability.value === 'data') query.queryable = 'true'
    if (filters.availability.value === 'metaOnly') query.type = 'metaOnly'
    else if (staticFilters?.types?.length) query.type = staticFilters.types.join(',')
    if (filters.ids.value?.length) query.ids = filters.ids.value.join(',')
    // No sort during a text search: let data-fair rank results by relevance
    if (sortValue && !filters.search.value) query.sort = sortValue
    return query
  },
  mockDataFactory: () => {
    const session = useSessionAuthenticated()
    return Array.from({ length: 6 }, (_, i) => ({
      id: `dataset-${i + 1}`,
      slug: `dataset-${i + 1}`,
      title: `Lorem ipsum ${i + 1}`,
      summary: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
      dataUpdatedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      owner: session.account.value,
      extras: {},
      topics: [{ id: 'topic-1', title: 'Lorem', color: '#45d31d' }],
      isMetaOnly: false,
    }))
  }
})

const sortItems = [
  { title: t('sort.createdAt'), value: 'createdAt' },
  { title: t('sort.modified'), value: 'modified' },
  { title: t('sort.title'), value: 'title' },
  { title: portalConfig.value?.labelsOverrides?.owner || t('sort.owner'), value: 'owner.departmentName' }
]
</script>
