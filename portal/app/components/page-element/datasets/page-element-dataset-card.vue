<template>
  <content-unavailable
    v-if="unavailable"
    :class="element.mb !== 0 && `mb-${element.mb ?? 4}`"
  />
  <content-restricted
    v-else-if="restricted"
    :class="element.mb !== 0 && `mb-${element.mb ?? 4}`"
  />
  <dataset-card
    v-else-if="datasetFetch.data?.value"
    :class="element.mb !== 0 && `mb-${element.mb ?? 4}`"
    :dataset="datasetFetch.data?.value"
    :card-config="(!element.usePortalConfig && element.cardConfig) ? element.cardConfig : portalConfig.datasets.card"
    :is-portal-config="element.usePortalConfig || !element.cardConfig"
  />
</template>

<script setup lang="ts">
import type { Dataset } from '#api/types/index.ts'
import type { DatasetCardElement } from '#api/types/page-elements/index.ts'

const { element } = defineProps<{ element: DatasetCardElement }>()
const { portalConfig, preview } = usePortalStore()

const fetch = preview ? useFetch<Dataset> : useLocalFetch<Dataset>
const datasetFetch = fetch(() => element.dataset?.id ? '/data-fair/api/v1/datasets/' + element.dataset?.id : '', { immediate: false })

const unavailable = computed(() => isContentUnavailable(datasetFetch.error?.value))
const restricted = computed(() => isContentRestricted(datasetFetch.error?.value))

watch(() => element.dataset?.id, (id) => {
  if (id) datasetFetch.refresh()
}, { immediate: true })

</script>
