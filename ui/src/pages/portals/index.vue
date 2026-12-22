<template>
  <v-container data-iframe-height>
    <!-- Skeleton loader-->
    <v-row
      v-if="portalsFetch.loading.value"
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
        <v-skeleton-loader
          :class="$vuetify.theme.current.dark ? 'w-100' : 'w-100 skeleton'"
          height="200"
          type="article"
        />
      </v-col>
    </v-row>

    <!-- List fetch failed -->
    <df-layout-fetch-error
      v-else-if="portalsFetch.error.value"
      :error="portalsFetch.error.value"
    >
      <template #actions>
        <v-btn
          :prepend-icon="mdiRefresh"
          color="primary"
          variant="flat"
          @click="portalsFetch.refresh()"
        >
          {{ t('retry') }}
        </v-btn>
      </template>
    </df-layout-fetch-error>

    <!-- No portals, or none matching the search -->
    <df-layout-empty-state
      v-else-if="!displayPortals.length"
      :btn-text="t('createPortal')"
      :can-create="session.state.accountRole === 'admin'"
      :has-search="!!search"
      :icon="mdiMonitorDashboard"
      :no-data-text="t('noPortalsCreated')"
      :no-result-text="t('noPortalsDisplayed')"
      btn-to="/portals/new"
    />

    <!-- List of portals -->
    <template v-else>
      <v-row class="d-flex align-stretch">
        <v-col
          v-for="portal in displayPortals"
          :key="portal._id"
          md="4"
          sm="6"
          cols="12"
        >
          <portal-card
            :portal="portal"
            :show-owner="showAll || !!(portal.owner.department && !session.state.account.department)"
          />
        </v-col>
      </v-row>
    </template>

    <!-- Actions -->
    <portals-actions
      v-if="portalsFetch.data.value"
      v-model:search="search"
      v-model:sort="sort"
      v-model:show-all="showAll"
    />
  </v-container>
</template>

<i18n lang="yaml">
  en:
    retry: Retry
    noPortalsCreated: You haven't created any portals yet.
    createPortal: Create a new portal
    noPortalsDisplayed: No results match the search criteria.
    portals: Portals
    portalDisplayed: No portals | {displayed}/{count} portal displayed | {displayed}/{count} portals displayed

  fr:
    retry: Réessayer
    noPortalsCreated: Vous n'avez pas encore créé de portail.
    createPortal: Créer un nouveau portail
    noPortalsDisplayed: Aucun résultat ne correspond aux critères de recherche.
    portals: Portails
    portalDisplayed: Aucun portail | {displayed}/{count} portail affiché | {displayed}/{count} portails affichés

</i18n>

<script setup lang="ts">
import type { Portal } from '#api/types/portal/index'
import { mdiMonitorDashboard, mdiRefresh } from '@mdi/js'

const session = useSessionAuthenticated()
const showAll = useBooleanSearchParam('showAll')
const search = useStringSearchParam('q')
const sort = useStringSearchParam('sort', 'createdAt:-1')
const { t } = useI18n()

// Restrict to portals actually owned by the session's account: drops portals
// that are only contribute-shared via contributorDepartments.
const ownerFilter = computed(() => {
  const a = session.state.account
  let o = a.type + ':' + a.id
  if (a.department) o += ':' + a.department
  return o
})

const portalsParams = computed(() => {
  const params: Record<string, any> = {
    size: 10000,
    sort: sort.value,
    select: '_id,config.title,config.description,config.authentication,ingress.url,owner',
    owner: ownerFilter.value
  }
  if (showAll.value) {
    params.showAll = true
    delete params.owner
  }
  return params
})

const portalsFetch = useFetch<{ results: Portal[], count: number }>($apiPath + '/portals', { query: portalsParams, notifError: false })

const displayPortals = computed(() => {
  const portals = (portalsFetch.data.value?.results ?? [])
  if (!search.value) return portals
  const q = search.value.toLowerCase()
  return portals.filter(portal =>
    portal.config.title.toLowerCase().includes(q) ||
    (portal.ingress?.url ?? '').replace(/^https?:\/\//, '').toLowerCase().includes(q)
  )
})

watch(
  [() => portalsFetch.data.value?.count, () => displayPortals.value.length],
  ([count, displayed]) => {
    setBreadcrumbs([{ text: count === undefined ? t('portals') : t('portalDisplayed', { count, displayed }) }])
  },
  { immediate: true }
)

</script>
