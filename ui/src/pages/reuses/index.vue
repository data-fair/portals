<template>
  <v-container data-iframe-height>
    <!-- Skeleton loader-->
    <v-row
      v-if="reusesFetch.loading.value"
      class="d-flex align-stretch"
    >
      <v-col
        v-for="i in 9"
        :key="i"
        md="4"
        sm="6"
        cols="12"
        class="d-flex"
      >
        <card-skeleton />
      </v-col>
    </v-row>

    <!-- List fetch failed -->
    <df-layout-fetch-error
      v-else-if="reusesFetch.error.value"
      :error="reusesFetch.error.value"
      :retry="reusesFetch.refresh"
    />

    <!-- No reuses, or none matching the filters -->
    <df-layout-empty-state
      v-else-if="!displayReuses.length"
      :btn-text="t('createReuse')"
      :has-search="isFiltered"
      :icon="mdiPageNext"
      :no-data-text="t('noReusesCreated')"
      :no-result-text="t('noReusesDisplayed')"
      btn-to="/reuses/new"
      can-create
    />

    <!-- List of reuses -->
    <v-row
      v-else
      class="d-flex align-stretch df-card-grid"
    >
      <v-col
        v-for="reuse in displayReuses"
        :key="reuse._id"
        md="4"
        sm="6"
        cols="12"
      >
        <reuse-card-ui
          :reuse="reuse"
          :portals-by-id="portalsById"
        />
      </v-col>
    </v-row>

    <!-- Actions -->
    <reuses-actions
      v-model:search="search"
      v-model:sort="sort"
      v-model:show-all="showAll"
      v-model:portals-selected="portals"
      v-model:requested-portals-selected="requestedPortals"
      :facets="facets"
    />
  </v-container>
</template>

<i18n lang="yaml">
  en:
    createReuse: Create a reuse
    noReusesCreated: You haven't created any reuses yet.
    noReusesDisplayed: No results match the search criteria.
    reuses: Reuses
    reusesDisplayed: No reuses | {displayed}/{count} reuse displayed | {displayed}/{count} reuses displayed

  fr:
    createReuse: Créer une réutilisation
    noReusesCreated: Vous n'avez pas encore créé de réutilisation.
    noReusesDisplayed: Aucun résultat ne correspond aux critères de recherche.
    reuses: Réutilisations
    reusesDisplayed: Aucune réutilisation | {displayed}/{count} réutilisation affichée | {displayed}/{count} réutilisations affichées

</i18n>

<script setup lang="ts">
import type { ReusesGetRes, ReusesFacets } from '#api/doc/reuses/get-res'
import { mdiPageNext } from '@mdi/js'
import cardSkeleton from '~/components/card/card-skeleton.vue'

const showAll = useBooleanSearchParam('showAll')
const search = useStringSearchParam('q')
const sort = useStringSearchParam('sort', 'createdAt:-1')
const portals = useStringsArraySearchParam('portal')
const requestedPortals = useStringsArraySearchParam('requestedPortal')
const { t } = useI18n()

const reusesParams = computed(() => {
  const params: Record<string, any> = {
    size: 10000,
    sort: sort.value,
    select: '_id,title,owner,submitter,createdAt,updatedAt,portals,requestedPortals,config.author,config.datasets'
  }
  if (portals.value.length) params.portal = portals.value.join(',')
  if (requestedPortals.value.length) params.requestedPortal = requestedPortals.value.join(',')
  if (showAll.value) params.showAll = 'true'
  return params
})

const reusesFetch = useFetch<ReusesGetRes>($apiPath + '/reuses', { query: reusesParams, notifError: false })
const facets = computed<ReusesFacets>(() => reusesFetch.data.value?.facets ?? { portals: {}, requestedPortals: {} })

const portalsById = usePortalsById(showAll)
const isFiltered = computed(() => !!search.value || portals.value.length > 0 || requestedPortals.value.length > 0)
const displayReuses = computed(() => {
  const reuses = (reusesFetch.data.value?.results ?? [])
  if (!search.value) return reuses
  return reuses.filter(reuse => reuse.title.toLowerCase().includes(search.value.toLowerCase()))
})

watch(
  [() => reusesFetch.data.value?.count, () => displayReuses.value.length],
  ([count, displayed]) => {
    setBreadcrumbs([{ text: count === undefined ? t('reuses') : t('reusesDisplayed', { count, displayed }) }])
  },
  { immediate: true }
)

</script>
