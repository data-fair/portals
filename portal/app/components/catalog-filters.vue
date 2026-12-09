<template>
  <!-- Search -->
  <v-col
    v-if="showFilter('search')"
    :lg="colSize"
    cols="12"
    md="6"
  >
    <v-text-field
      v-model="search"
      :append-inner-icon="mdiMagnify"
      :label="t('search')"
      :aria-label="t(`searchByType.${catalogType}`)"
      :density="config.filters?.density ?? portalConfig.defaults?.density ?? 'comfortable'"
      :rounded="config.filters?.rounded ?? portalConfig.defaults?.rounded"
      variant="outlined"
      autofocus
      clearable
      hide-details
      @keyup.enter="filters.search.value = search"
      @click:append-inner="filters.search.value = search"
      @click:clear="filters.search.value = ''"
    />
  </v-col>

  <!-- Concepts filter (datasets only) -->
  <v-col
    v-if="showFilter('concepts')"
    :lg="colSize"
    cols="12"
    md="6"
  >
    <v-autocomplete
      v-model="filters.concepts.value"
      :items="conceptsItems"
      :label="t('filters.concepts')"
      :no-data-text="t('filters.noConcepts')"
      :density="config.filters?.density ?? portalConfig.defaults?.density ?? 'comfortable'"
      :rounded="config.filters?.rounded ?? portalConfig.defaults?.rounded"
      variant="outlined"
      chips
      clearable
      closable-chips
      multiple
      hide-details
    />
  </v-col>

  <!-- Base Application filter (applications only) -->
  <v-col
    v-if="showFilter('base-application')"
    :lg="colSize"
    cols="12"
    md="6"
  >
    <v-autocomplete
      v-model="filters.baseApplication.value"
      :items="baseApplicationItems"
      :label="t('filters.baseApplication')"
      :no-data-text="t('filters.noBaseApplication')"
      :density="config.filters?.density ?? portalConfig.defaults?.density ?? 'comfortable'"
      :rounded="config.filters?.rounded ?? portalConfig.defaults?.rounded"
      variant="outlined"
      chips
      clearable
      closable-chips
      multiple
      hide-details
    />
  </v-col>

  <!-- Topics filters -->
  <v-col
    v-if="showFilter('topics')"
    :lg="colSize"
    cols="12"
    md="6"
  >
    <v-autocomplete
      v-model="filters.topics.value"
      :label="t('filters.topics')"
      :no-data-text="t('filters.noTopics')"
      :items="topicsItems"
      :item-title="(item) => `${item.value.title} (${item.count})`"
      :item-value="(item) => item.value.id"
      :density="config.filters?.density ?? portalConfig.defaults?.density ?? 'comfortable'"
      :rounded="config.filters?.rounded ?? portalConfig.defaults?.rounded"
      variant="outlined"
      chips
      clearable
      closable-chips
      multiple
      hide-details
    >
      <template #chip="{ props, item }">
        <v-chip
          v-bind="props"
          :prepend-icon="item.value.icon?.svgPath"
        />
      </template>

      <template #item="{ props, item }">
        <v-list-item
          v-bind="props"
          :prepend-icon="item.value.icon?.svgPath"
        />
      </template>
    </v-autocomplete>
  </v-col>

  <!-- Keywords filters (datasets only) -->
  <v-col
    v-if="showFilter('keywords')"
    :lg="colSize"
    cols="12"
    md="6"
  >
    <v-autocomplete
      v-model="filters.keywords.value"
      :label="t('filters.keywords')"
      :no-data-text="t('filters.noKeywords')"
      :items="keywordsItems"
      :item-title="(item) => `${item.value} (${item.count})`"
      :density="config.filters?.density ?? portalConfig.defaults?.density ?? 'comfortable'"
      :rounded="config.filters?.rounded ?? portalConfig.defaults?.rounded"
      item-value="value"
      variant="outlined"
      chips
      clearable
      closable-chips
      multiple
      hide-details
    />
  </v-col>

  <!-- Owners filters -->
  <v-col
    v-if="showFilter('owners')"
    :lg="colSize"
    cols="12"
    md="6"
  >
    <v-autocomplete
      v-model="filters.owners.value"
      :label="portalConfig.labelsOverrides?.owner || t('filters.owners')"
      :no-data-text="t(`filters.${portalConfig.labelsOverrides?.owner ? 'noChoices' : 'noOwners'}`)"
      :items="ownersItems"
      :density="config.filters?.density ?? portalConfig.defaults?.density ?? 'comfortable'"
      :rounded="config.filters?.rounded ?? portalConfig.defaults?.rounded"
      variant="outlined"
      chips
      clearable
      closable-chips
      multiple
      hide-details
    >
      <template #chip="{ props, item }">
        <v-chip
          v-bind="props"
          :prepend-avatar="item.avatar"
        />
      </template>

      <template #item="{ props, item }">
        <v-list-item
          v-bind="props"
          :prepend-avatar="item.avatar"
        />
      </template>
    </v-autocomplete>
  </v-col>

  <!-- Include past events filter -->
  <v-col
    v-if="showFilter('include-past')"
    :lg="colSize"
    cols="12"
    md="6"
  >
    <v-checkbox
      v-model="filters.includePast.value"
      :label="t('filters.includePastEvents')"
      :density="config.filters?.density ?? portalConfig.defaults?.density ?? 'comfortable'"
      :rounded="config.filters?.rounded ?? portalConfig.defaults?.rounded"
      color="primary"
      hide-details
    />
  </v-col>

  <!-- Data availability filter (datasets only) -->
  <v-col
    v-if="showFilter('queryable')"
    :lg="colSize"
    cols="12"
    md="6"
  >
    <v-select
      :model-value="filters.availability.value || null"
      :items="availabilityItems"
      :label="t('filters.availability')"
      :density="config.filters?.density ?? portalConfig.defaults?.density ?? 'comfortable'"
      :rounded="config.filters?.rounded ?? portalConfig.defaults?.rounded"
      variant="outlined"
      clearable
      hide-details
      @update:model-value="filters.availability.value = $event ?? ''"
    />
  </v-col>

  <!-- Sort/Order -->
  <v-col
    v-if="showFilter('sort')"
    :lg="colSize"
    cols="12"
    md="6"
  >
    <catalog-sort
      v-model:sort="sort"
      v-model:order="order"
      :items="sortItems"
      :density="config.filters?.density ?? portalConfig.defaults?.density ?? 'comfortable'"
      :rounded="config.filters?.rounded ?? portalConfig.defaults?.rounded"
      :drawer="drawer"
      :disabled="!!filters.search.value"
    />
  </v-col>
</template>

<i18n lang="yaml">
  en:
    export: Export filtered data as CSV
    filters:
      concepts: Concepts
      baseApplication: Base Applications
      topics: Topics
      keywords: Keywords
      owners: Owners
      availability: Dataset type
      data: Data available
      metaOnly: Metadata only
      includePastEvents: Include past events
      noConcepts: No concepts available
      noBaseApplication: No base applications available
      noTopics: No topics available
      noKeywords: No keywords available
      noOwners: No owners available
      noChoices: No choices available # When a label is overridden
    search: Search
    searchByType:
      datasets: Search for a dataset
      applications: Search for a visualization
      reuses: Search for a reuse
      events: Search for an event
      news: Search for a news item
    sort:
      createdAt: Creation date
      modified: Update date
      updatedAt: Update date
      title: Alphabetical order
      owner: Owner
      startDate: Start date
      date: Publication date

  fr:
    export: Exporter les données filtrées au format CSV
    filters:
      concepts: Concepts
      baseApplication: Applications de base
      topics: Thématiques
      keywords: Mots-clés
      owners: Propriétaires
      availability: Type de jeu de données
      data: Données disponibles
      metaOnly: Métadonnées seules
      includePastEvents: Inclure les événements passés
      noConcepts: Aucun concept disponible
      noBaseApplication: Aucune application de base disponible
      noTopics: Aucune thématique disponible
      noKeywords: Aucun mot-clé disponible
      noOwners: Aucun propriétaire disponible
      noChoices: Aucun choix disponible # When owner label is overridden
    search: Rechercher
    searchByType:
      datasets: Rechercher un jeu de données
      applications: Rechercher une visualisation
      reuses: Rechercher une réutilisation
      events: Rechercher un événement
      news: Rechercher une actualité
    sort:
      createdAt: Date de création
      modified: Date de mise à jour
      updatedAt: Date de mise à jour
      title: Ordre alphabétique
      owner: Propriétaire
      startDate: Date de début
      date: Date de publication
</i18n>

<script setup lang="ts">
import type { DatasetsCatalogElement, ApplicationsCatalogElement, ReusesCatalogElement, EventCatalogElement, NewsCatalogElement } from '#api/types/page'
import type { Account } from '@data-fair/lib-vue/session'
import { mdiMagnify, mdiHome, mdiBook } from '@mdi/js'

type Concept = {
  id: string
  title: string
  description?: string
  identifiers: string[]
  type: string
  tag: string
  private: boolean
}

type BaseApplication = {
  url: string
  title: string
}

type CatalogType = 'datasets' | 'applications' | 'reuses' | 'events' | 'news'
type FilterType = 'search' | 'include-past' | 'concepts' | 'base-application' | 'topics' | 'keywords' | 'owners' | 'queryable' | 'sort'

const { t } = useI18n()
const { departmentLabel } = useDisplayOwner()
const { portal, preview, portalConfig } = usePortalStore()

const { config, catalogType, drawer } = defineProps<{
  config: DatasetsCatalogElement | ApplicationsCatalogElement | ReusesCatalogElement | EventCatalogElement | NewsCatalogElement
  catalogType: CatalogType
  drawer?: boolean
}>()

// the defaultSort schema default of each catalog type, as in the useCatalog call of its page element
const defaultSortFallbacks: Record<CatalogType, string> = {
  datasets: 'createdAt:-1',
  applications: 'createdAt:-1',
  reuses: 'updatedAt:-1',
  events: 'startDate:1',
  news: 'date:-1'
}
const defaultSort = config.defaultSort ?? defaultSortFallbacks[catalogType]

const filters = {
  search: useStringSearchParam('q'),
  includePast: useBooleanSearchParam('include-past'),
  concepts: useStringsArraySearchParam('concepts'),
  baseApplication: useStringsArraySearchParam('base-application'),
  topics: useStringsArraySearchParam('topics'),
  keywords: useStringsArraySearchParam('keywords'),
  owners: useStringsArraySearchParam('owner'),
  availability: useStringSearchParam('availability'),
  sort: useStringSearchParam('sort', { default: defaultSort })
}

const staticFilters = ('staticFilters' in config ? config.staticFilters : undefined) as
  NonNullable<DatasetsCatalogElement['staticFilters']> & NonNullable<ApplicationsCatalogElement['staticFilters']> | undefined

// an option the static types already rule out would always list no dataset
const availabilityItems = computed(() => {
  const types = staticFilters?.types ?? []
  const items = []
  if (!(types.length === 1 && types[0] === 'metaOnly')) items.push({ title: t('filters.data'), value: 'data' })
  if (!types.length || types.includes('metaOnly')) items.push({ title: t('filters.metaOnly'), value: 'metaOnly' })
  return items
})

const search = ref<string>(filters.search.value || '')
const sort = ref<string>()
const order = ref<'-1' | '1'>()

const showFilter = (filter: FilterType) => ((config.filters?.items ?? []) as FilterType[]).includes(filter)

// Compute best column size based on number of filters shown
const colSizeByCount: Record<number, number> = { 2: 6, 3: 4, 4: 6, 5: 4, 6: 4 }
const colSize = computed(() => {
  if (drawer) return 12
  const count = config.filters?.items?.length || 0
  return colSizeByCount[count] ?? 6
})

type Facets = {
  concepts: { value: string; count: number }[]
  'base-application': { value: BaseApplication; count: number }[]
  topics: { value: { id: string; title: string; color: string; icon?: { svgPath: string } }; count: number }[]
  keywords: { value: string; count: number }[]
  owner: { value: Account; count: number }[]
}

let catalogFetch: ReturnType<typeof useLocalFetch<{ facets: Facets }>> | undefined
let conceptsFetch: ReturnType<typeof useLocalFetch<Concept[]>> | undefined
if (!preview && (catalogType === 'datasets' || catalogType === 'applications')) {
  const facetsToFetch = []
  // Common
  if (showFilter('topics')) facetsToFetch.push('topics')
  if (showFilter('concepts')) facetsToFetch.push('concepts')
  if (showFilter('owners')) facetsToFetch.push('owner')

  // Specific
  if (showFilter('base-application')) facetsToFetch.push('base-application')
  if (showFilter('keywords')) facetsToFetch.push('keywords')

  const endpoint = catalogType === 'datasets' ? '/data-fair/api/v1/catalog/datasets' : '/data-fair/api/v1/applications'
  catalogFetch = useLocalFetch<{ facets: Facets }>(endpoint, {
    query: {
      publicationSites: 'data-fair-portals:' + portal.value._id, // Only used by /applications
      facets: facetsToFetch.join(','),
      size: 0,
      ...staticFiltersQuery(staticFilters)
    }
  })

  if (showFilter('concepts')) conceptsFetch = useLocalFetch<Concept[]>('/data-fair/api/v1/vocabulary')
}

const previewFacets: Facets = {
  concepts: [
    { value: 'concept-a', count: 4 },
    { value: 'concept-b', count: 2 }
  ],
  'base-application': [
    { value: { url: 'https://example.com/app-1/', title: 'Lorem ipsum 1' }, count: 3 },
    { value: { url: 'https://example.com/app-2/', title: 'Lorem ipsum 2' }, count: 5 }
  ],
  topics: [
    { value: { id: 'topic-1', title: 'Lorem', color: '#45d31d', icon: { svgPath: mdiHome } }, count: 5 },
    { value: { id: 'topic-2', title: 'Ipsum', color: '#1d6bd3', icon: { svgPath: mdiBook } }, count: 3 },
    { value: { id: 'topic-3', title: 'Dolor', color: '#d31d6b' }, count: 2 }
  ],
  keywords: [
    { value: 'keyword-1', count: 6 },
    { value: 'keyword-2', count: 2 }
  ],
  owner: [
    { value: { type: 'organization', id: 'test_org1', name: 'Test Org 1' }, count: 4 },
    { value: { type: 'organization', id: 'test_org1', name: 'Test Org 1', department: 'dep1', departmentName: 'Lorem ipsum' }, count: 2 }
  ]
}
const facets = computed(() => preview ? previewFacets : (catalogFetch?.data.value?.facets ?? { concepts: [], 'base-application': [], topics: [], keywords: [], owner: [] }))

// the facets of a field ignore the filter on this same field, only offer the choices allowed by the static filters
const topicsItems = computed(() => facets.value.topics.filter(facet => isStaticFilterAllowed(facet.value.id, staticFilters?.includedTopics)))
const keywordsItems = computed(() => facets.value.keywords.filter(facet => isStaticFilterAllowed(facet.value, staticFilters?.includedKeywords)))

const conceptsItems = computed(() => {
  const conceptsList = preview
    ? [
        { id: 'concept-a', title: 'Concept A', identifiers: ['concept-a'], type: 'tag', tag: 'concept-a', private: false },
        { id: 'concept-b', title: 'Concept B', identifiers: ['concept-b'], type: 'tag', tag: 'concept-b', private: false }
      ] as Concept[]
    : (conceptsFetch?.data.value ?? [])
  const selected = filters.concepts.value ?? []
  const titleMap = new Map(conceptsList.map(c => [c.identifiers[0], c.title]))

  // Build items from facets
  const items = facets.value.concepts.filter(facet => isStaticFilterAllowed(facet.value, staticFilters?.includedConcepts)).map(facet => {
    const title = titleMap.get(facet.value) ?? facet.value
    return { title: `${title} (${facet.count})`, value: facet.value }
  })

  // Add selected concepts for filters that are not in facets (count = 0)
  selected.forEach(identifier => {
    if (!items.some(item => item.value === identifier)) {
      const title = titleMap.get(identifier) ?? identifier
      items.push({ title: `${title} (0)`, value: identifier })
    }
  })

  return items
})

const baseApplicationItems = computed(() => {
  return facets.value['base-application']
    .filter(facet => isStaticFilterAllowed(facet.value.url, staticFilters?.includedBaseApplications))
    .map(facet => ({
      title: `${facet.value.title} (${facet.count})`,
      value: facet.value.url
    }))
})

const ownersItems = computed(() => {
  return facets.value.owner.map(facet => {
    const owner = facet.value
    let title = departmentLabel(owner.department, owner.departmentName) ?? owner.name
    title += ` (${facet.count})`
    const value = `${owner.type}:${owner.id}:` + (owner.department ? `${owner.department}` : '-')
    const avatar = owner.department
      ? `/simple-directory/api/avatars/${owner.type}/${owner.id}/${owner.department}/avatar.png`
      : `/simple-directory/api/avatars/${owner.type}/${owner.id}/avatar.png`

    return { title, value, avatar }
  }).filter(item => isStaticFilterAllowed(item.value, staticFilters?.includedOwners, staticFilters?.excludedOwners))
})

// Update filters.sort param when sort or order change
watch([sort, order], () => {
  const [defaultField, defaultOrder] = defaultSort.split(':')
  const field = sort.value || defaultField
  const ord = order.value || defaultOrder as '-1' | '1'
  filters.sort.value = `${field}:${ord}`
})

// Sort items depend on catalog type
const sortItems = computed(() => {
  const ownerLabel = portalConfig.value?.labelsOverrides?.owner || t('sort.owner')
  switch (catalogType) {
    case 'datasets':
      return [
        { title: t('sort.createdAt'), value: 'createdAt' },
        { title: t('sort.modified'), value: 'modified' },
        { title: t('sort.title'), value: 'title' },
        { title: ownerLabel, value: 'owner.departmentName' }
      ]
    case 'reuses':
      return [
        { title: t('sort.updatedAt'), value: 'updatedAt' },
        { title: t('sort.title'), value: 'title' }
      ]
    case 'events':
      return [
        { title: t('sort.title'), value: 'title' },
        { title: t('sort.startDate'), value: 'startDate' }
      ]
    case 'news':
      return [
        { title: t('sort.date'), value: 'date' }
      ]
    default:
      return [
        { title: t('sort.createdAt'), value: 'createdAt' },
        { title: t('sort.updatedAt'), value: 'updatedAt' },
        { title: t('sort.title'), value: 'title' },
        { title: ownerLabel, value: 'owner.departmentName' }
      ]
  }
})

</script>
