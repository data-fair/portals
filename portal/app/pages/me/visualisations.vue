<template>
  <h1 class="d-sr-only">
    {{ t('myVisualisations') }}
  </h1>

  <d-frame-wrapper
    :iframe-title="t('myVisualisations')"
    :src="`/data-fair/embed/user-visualisations/?site=${encodeURIComponent('data-fair-portals:' + portal._id)}`"
    :adapter.prop="stateChangeAdapter"
    class="fill-height"
    resize="no"
    sync-path="/me/visualisations/"
    sync-params
  />
</template>

<i18n lang="yaml">
  en:
    myVisualisations: My visualisations
  fr:
    myVisualisations: Mes visualisations
</i18n>

<script setup lang="ts">
import createStateChangeAdapter from '@data-fair/frame/lib/vue-router/state-change-adapter.js'

const { t } = useI18n()
const { portal } = usePortalStore()

// Handle navigation from the iframe to the parent app
const stateChangeAdapter = createStateChangeAdapter(useRouter())

useNavigationStore().setBreadcrumbs([{ title: t('myVisualisations') }])
useHead({ title: t('myVisualisations') })
</script>
