<template>
  <!-- Basic elements -->
  <page-element-title
    v-if="element.type === 'title'"
    :element="element"
    :context="context"
  />
  <page-element-text
    v-else-if="element.type === 'text'"
    :element="element"
  />
  <page-element-alert
    v-else-if="element.type === 'alert'"
    :element="element"
  />
  <page-element-image
    v-else-if="element.type === 'image'"
    :element="element"
    :context="context"
  />
  <page-element-iframe
    v-else-if="element.type === 'iframe'"
    :element="element"
  />
  <page-element-icon
    v-else-if="element.type === 'icon'"
    :element="element"
  />
  <page-element-mermaid
    v-else-if="element.type === 'mermaid'"
    :element="element"
  />

  <!-- Navigation elements -->
  <page-element-button
    v-else-if="element.type === 'button'"
    :element="element"
  />
  <page-element-menu
    v-else-if="element.type === 'menu'"
    :element="element"
  />
  <page-element-breadcrumbs
    v-else-if="element.type === 'breadcrumbs'"
    :element="element"
  />
  <page-element-group-pages
    v-else-if="element.type === 'group-pages'"
    :element="element"
  />

  <!-- Functional blocks -->
  <page-element-search
    v-else-if="element.type === 'search'"
    :element="element"
    :context="context"
  />
  <page-element-topics
    v-else-if="element.type === 'topics'"
    :element="element"
  />
  <page-element-metrics
    v-else-if="element.type === 'metrics'"
    :element="element"
  />
  <page-element-contact
    v-else-if="element.type === 'contact'"
    :element="element"
  />
  <page-element-custom-agent
    v-else-if="element.type === 'custom-agent'"
    :element="element"
  />

  <!-- Datasets -->
  <page-element-datasets-catalog
    v-else-if="element.type === 'datasets-catalog'"
    :element="element"
    :context="context"
  >
    <template #page-elements="vjsfContext">
      <slot
        name="page-elements"
        v-bind="vjsfContext"
      />
    </template>
  </page-element-datasets-catalog>
  <page-element-datasets-list
    v-else-if="element.type === 'datasets-list'"
    :element="element"
  />
  <page-element-dataset-card
    v-else-if="element.type === 'dataset-card'"
    :element="element"
  />
  <page-element-dataset-table
    v-else-if="element.type === 'dataset-table'"
    :element="element"
  />
  <page-element-dataset-form
    v-else-if="element.type === 'dataset-form'"
    :element="element"
  />
  <page-element-dataset-download
    v-else-if="element.type === 'dataset-download'"
    :element="element"
  />

  <!-- Applications -->
  <page-element-applications-catalog
    v-else-if="element.type === 'applications-catalog'"
    :element="element"
    :context="context"
  >
    <template #page-elements="vjsfContext">
      <slot
        name="page-elements"
        v-bind="vjsfContext"
      />
    </template>
  </page-element-applications-catalog>
  <page-element-applications-list
    v-else-if="element.type === 'applications-list'"
    :element="element"
  />
  <page-element-application
    v-else-if="element.type === 'application'"
    :element="element"
  />

  <!-- Reuses -->
  <page-element-reuses-catalog
    v-else-if="element.type === 'reuses-catalog'"
    :element="element"
    :context="context"
  >
    <template #page-elements="vjsfContext">
      <slot
        name="page-elements"
        v-bind="vjsfContext"
      />
    </template>
  </page-element-reuses-catalog>
  <page-element-reuses-list
    v-else-if="element.type === 'reuses-list'"
    :element="element"
  />
  <page-element-reuse-card
    v-else-if="element.type === 'reuse-card'"
    :element="element"
  />

  <!-- Events -->
  <page-element-event-catalog
    v-else-if="element.type === 'event-catalog'"
    :element="element"
    :context="context"
  >
    <template #page-elements="vjsfContext">
      <slot
        name="page-elements"
        v-bind="vjsfContext"
      />
    </template>
  </page-element-event-catalog>
  <page-element-event-list
    v-else-if="element.type === 'event-list'"
    :element="element"
  />
  <page-element-event-card
    v-else-if="element.type === 'event-card'"
    :element="element"
  />

  <!-- News -->
  <page-element-news-catalog
    v-else-if="element.type === 'news-catalog'"
    :element="element"
    :context="context"
  >
    <template #page-elements="vjsfContext">
      <slot
        name="page-elements"
        v-bind="vjsfContext"
      />
    </template>
  </page-element-news-catalog>
  <page-element-news-list
    v-else-if="element.type === 'news-list'"
    :element="element"
  />
  <page-element-news-card
    v-else-if="element.type === 'news-card'"
    :element="element"
  />

  <!-- Layout & structure elements -->
  <page-element-divider
    v-else-if="element.type === 'divider'"
    :element="element"
  />
  <page-element-banner
    v-else-if="element.type === 'banner'"
    :element="element"
    :context="context"
  >
    <template #page-elements="vjsfContext">
      <slot
        name="page-elements"
        v-bind="vjsfContext"
      />
    </template>
  </page-element-banner>
  <page-element-card
    v-else-if="element.type === 'card'"
    :element="element"
  >
    <template #page-elements="vjsfContext">
      <slot
        name="page-elements"
        v-bind="vjsfContext"
      />
    </template>
  </page-element-card>
  <page-element-two-columns
    v-else-if="element.type === 'two-columns'"
    :element="element"
  >
    <template #page-elements="vjsfContext">
      <slot
        name="page-elements"
        v-bind="vjsfContext"
      />
    </template>
  </page-element-two-columns>
  <page-element-responsive-grid
    v-else-if="element.type === 'responsive-grid'"
    :element="element"
    :context="context"
  >
    <template #page-elements="vjsfContext">
      <slot
        name="page-elements"
        v-bind="vjsfContext"
      />
    </template>
  </page-element-responsive-grid>
  <page-element-tabs
    v-else-if="element.type === 'tabs'"
    :element="element"
  >
    <template #page-elements="vjsfContext">
      <slot
        name="page-elements"
        v-bind="vjsfContext"
      />
    </template>
  </page-element-tabs>
  <page-element-expansion-panels
    v-else-if="element.type === 'expansion-panels'"
    :element="element"
  >
    <template #page-elements="vjsfContext">
      <slot
        name="page-elements"
        v-bind="vjsfContext"
      />
    </template>
  </page-element-expansion-panels>

  <div v-else>
    {{ t('unknownElement') }}
  </div>
</template>

<i18n lang="yaml">
  en:
    unknownElement: Unknown element
  fr:
    unknownElement: Élément inconnu
</i18n>

<script setup lang="ts">
import type { PageElement } from '#api/types/page'

const { t } = useI18n()

defineProps<{
  element: PageElement
  context: {
    isRoot: boolean
    index: number
    parentLength: number
  }
}>()
</script>
