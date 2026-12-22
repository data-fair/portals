<template>
  <layout-page>
    <page-error
      v-if="applicationFetch.error.value"
      :status-code="applicationFetch.error.value.statusCode || 503"
      :title="applicationFetch.error.value.statusCode === 404 ? t('notFound') : t('error')"
    />

    <!-- An application of the portal owner has its own page, without the provenance banner -->
    <page-error
      v-else-if="application && !application.originSite"
      :status-code="404"
      :title="t('notFound')"
    />

    <template v-else-if="application">
      <page-element-title
        :element="{
          type: 'title',
          content: application.title,
          titleTag: 'h1',
          titleSize: 'h4',
          line: portalConfig.applications.page.titleStyle
        }"
        class="mt-0"
      />

      <!-- Provenance: not validated by the portal owner -->
      <v-alert
        :text="t('provenance', { owner: portal.owner.name })"
        type="info"
        variant="tonal"
        density="compact"
        class="mb-4"
      />

      <d-frame-wrapper
        :iframe-title="`${t('visualisation')} - ${application.title}`"
        :src="`/data-fair/app/${$route.params.id}?d-frame=true&primary=${encodeURIComponent($vuetify.theme.current.colors.primary as string)}`"
        aspect-ratio
        sync-params
      />
    </template>
  </layout-page>
</template>

<i18n lang="yaml">
  en:
    visualisation: Visualisation
    notFound: The requested visualisation was not found
    error: An error occurred while loading the visualisation
    provenance: "Created by a user of the portal, not validated by {owner}."
  fr:
    visualisation: Visualisation
    notFound: La visualisation demandée n'a pas été trouvée
    error: Une erreur est survenue lors du chargement de la visualisation
    provenance: "Créée par un utilisateur du portail, non validée par {owner}."
</i18n>

<script setup lang="ts">
const { t } = useI18n()
const route = useRoute()
const { portal, portalConfig } = usePortalStore()

const applicationFetch = await useLocalFetch<{ title: string, summary?: string, originSite?: string }>(`/data-fair/api/v1/applications/${route.params.id}`)
const application = computed(() => applicationFetch.data.value)

usePageSeo({
  title: () => application.value?.title || t('visualisation'),
  description: () => application.value?.summary,
  noindex: true
})
</script>
