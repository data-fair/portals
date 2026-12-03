<template>
  <content-unavailable
    v-if="unavailable"
    :class="element.mb !== 0 && `mb-${element.mb ?? 4}`"
  />
  <v-row
    v-else
    :class="['d-flex align-stretch', element.mb !== 0 && `mb-${element.mb ?? 4}`]"
  >
    <v-col
      v-for="dataset in displayedDatasets"
      :key="dataset.id"
      :md="12 / (element.columns || 3)"
      cols="12"
    >
      <dataset-card
        :dataset="dataset"
        :card-config="(!element.usePortalConfig && element.cardConfig) ? element.cardConfig : portalConfig.datasets.card"
        :is-portal-config="element.usePortalConfig || !element.cardConfig"
      />
    </v-col>
  </v-row>
</template>

<script setup lang="ts">
import type { Dataset } from '#api/types/index.ts'
import type { DatasetsListElement } from '#api/types/page-elements/index.ts'

type DatasetFetch = { count: number; results: Omit<Dataset, 'userPermissions'>[] }

const { element } = defineProps<{ element: DatasetsListElement }>()
const { portal, portalConfig, preview } = usePortalStore()

let displayedDatasets: ComputedRef<DatasetFetch['results']>
let unavailable: ComputedRef<boolean>

if (!preview) {
  const ids = element.datasets?.map(d => d.id) || []
  const datasetsQuery = computed(() => ({
    select: 'id,slug,title,summary,dataUpdatedAt,updatedAt,modified,extras,bbox,topics,keywords,image,isMetaOnly,owner,completeness,-userPermissions',
    ids: element.mode === 'custom' ? ids.join(',') : undefined,
    publicationSites: 'data-fair-portals:' + portal.value._id,
    truncate: 250,
    size: element.mode !== 'custom' ? element.limit : undefined,
    // compatibility: a list without mode keeps the API's default order, which no mode reproduces
    sort: element.mode === 'lastUpdated' ? 'modified:-1' : element.mode === 'lastCreated' ? 'createdAt:-1' : undefined
  }))

  const datasetsFetch = useLocalFetch<DatasetFetch>('/data-fair/api/v1/datasets', { query: datasetsQuery })
  unavailable = computed(() => isContentUnavailable(datasetsFetch.error.value))
  displayedDatasets = computed(() => {
    const results = datasetsFetch.data.value?.results || []
    if (element.mode === 'custom') return [...results].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)) // order by element.datasets
    return results
  })
} else {
  const session = useSessionAuthenticated()
  unavailable = computed(() => false)

  // Mock data for preview
  displayedDatasets = computed(() => {
    return Array.from({ length: element.mode === 'custom' ? (element.datasets?.length || 1) : element.limit }, (_, i) => ({
      id: `dataset-${i + 1}`,
      slug: `dataset-${i + 1}`,
      title: element.datasets?.[i]?.title || `Lorem ipsum ${i + 1}`,
      summary: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
      dataUpdatedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      owner: session.account.value,
      topics: [{ id: 'topic-1', title: 'Lorem', color: '#45d31d' }],
      completeness: { score: 80, criteria: [] },
      extras: { applications: [{ id: 'application-1', updatedAt: new Date().toISOString() }] },
      isMetaOnly: false
    }))
  })
}

</script>
