<template>
  <v-row
    v-if="link"
    class="my-4 justify-center"
  >
    <nav-link
      :link="link"
      :config="portalConfig.navLinksConfig"
    />
  </v-row>
</template>

<i18n lang="yaml">
  en:
    back: Back to {title}
    backToCatalog:
      datasets: Back to datasets catalog
      applications: Back to applications catalog
  fr:
    back: Retour à {title}
    backToCatalog:
      datasets: Retour au catalogue de données
      applications: Retour au catalogue de visualisations
</i18n>

<script setup lang="ts">
import type { LinkItem } from '#api/types/page-elements/index.ts'
import { mdiChevronLeft } from '@mdi/js'

const { catalog, catalogExists, catalogTitle } = defineProps<{
  catalog: 'datasets' | 'applications'
  catalogExists: boolean
  catalogTitle: string
}>()

const { t } = useI18n()
const { portalConfig } = usePortalStore()
const { returnLink } = useNavigationStore()

const link = computed<LinkItem | undefined>(() => {
  const icon = { custom: mdiChevronLeft }
  if (returnLink.value) {
    const { path, title } = returnLink.value
    const fromCatalog = path.split(/[?#]/)[0] === `/${catalog}`
    return {
      type: 'external',
      href: path,
      target: false,
      title: fromCatalog ? t(`backToCatalog.${catalog}`) : t('back', { title }),
      icon
    }
  }
  if (catalogExists) return { type: 'standard', subtype: catalog, title: catalogTitle, icon }
  return undefined
})
</script>
