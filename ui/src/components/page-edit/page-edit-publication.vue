<template>
  <v-alert
    v-if="portalsFetch.error.value"
    :text="getErrorMsg(portalsFetch.error.value)"
    color="error"
    variant="outlined"
  />
  <v-alert
    v-else-if="portals && !portals.length"
    :title="t('noPortal')"
    type="warning"
    variant="outlined"
  >
    <template #append>
      <v-btn
        v-if="session.state.user.adminMode"
        to="/portals/new"
        color="primary"
      >
        {{ t('createPortal') }}
      </v-btn>
    </template>
  </v-alert>
  <template v-else-if="portals && page">
    <v-alert
      v-if="warnings.length"
      :title="t('warning.title')"
      type="warning"
      variant="outlined"
    >
      <p
        v-for="(warning,i) in warnings"
        :key="i"
      >
        {{ warning }}
      </p>
    </v-alert>

    <v-list lines="three">
      <v-list-item
        v-for="(portal,i) in portals"
        :key="i"
      >
        <v-list-item-title>
          <a
            :href="getPortalUrl(portal)"
            target="_blank"
          >{{ portal.title }}</a>
        </v-list-item-title>
        <v-list-item-subtitle
          v-if="page.owner.department"
          class="mb-2"
        >
          <span>{{ page.owner.name }}</span>
          <span v-if="portal.owner.department"> - {{ departmentLabel(portal.owner.department, portal.owner.departmentName) }}</span>
        </v-list-item-subtitle>
        <v-list-item-subtitle
          v-if="page.portals.includes(portal._id) && pageUrl"
          class="mb-2"
        >
          <a
            :href="getPortalUrl(portal) + pageUrl"
            target="_blank"
          >
            {{ getPortalUrl(portal) + pageUrl }}
          </a>
        </v-list-item-subtitle>
        <v-list-item-subtitle>
          <!-- Warning for home page that cannot be unpublished -->
          <v-alert
            v-if="page.type === 'home' && isPublished(portal)"
            :text="t('standardPage.cannotUnpublishHome')"
            class="mt-2"
            density="compact"
            type="warning"
            variant="outlined"
          />
          <!-- Warning for conflicting standard page -->
          <v-alert
            v-if="['home', 'contact', 'accessibility', 'terms-of-service', 'legal-notice', 'privacy-policy', 'cookie-policy', 'datasets', 'applications', 'reuses', 'event-catalog', 'news-catalog'].includes(page.type) && !isPublished(portal) && getExistingPageOnPortal(portal)"
            :text="t('standardPage.willReplace', { pageType: t(`pageType.${page.type}`), pageTitle: getExistingPageOnPortal(portal)!.title })"
            class="mt-2"
            density="compact"
            type="warning"
            variant="outlined"
          />
          <page-edit-menu
            v-if="pageMenus[portal._id]"
            :menu="pageMenus[portal._id]!"
            :page-title="page.config.title"
          />
          <v-row class="my-0">
            <v-switch
              :model-value="isPublished(portal)"
              :disabled="(warnings.length && !isPublished(portal)) || !canPublish(portal) || !canUnpublish(portal)"
              :label="t('published')"
              density="compact"
              class="mt-0 ml-6"
              @update:model-value="togglePortals(portal)"
            />
            <v-switch
              v-if="page.owner.type === 'organization' && !portal.staging && !page.portals.includes(portal._id)"
              :model-value="page.requestedPortals.includes(portal._id)"
              :disabled="(warnings.length && !page.requestedPortals.includes(portal._id)) || !canRequestPublication(portal)"
              :label="t('publicationRequested')"
              density="compact"
              class="mt-0 ml-6"
              @update:model-value="toggleRequestedPortals(portal._id)"
            />
          </v-row>
        </v-list-item-subtitle>
      </v-list-item>
    </v-list>
  </template>
</template>

<i18n lang="yaml">
  en:
    createPortal: Create a portal
    noPortal: You have not configured any portal yet.
    publicationRequested: Publication requested by a contributor
    published: Published
    warning:
      title: Cannot publish until these warnings are fixed
      content: The page is empty
    standardPage:
      cannotUnpublishHome: You cannot unpublish a home page. You can only replace it with another home page.
      willReplace: 'Publishing this {pageType} on this portal will replace the page "{pageTitle}" with this one.'
    pageType:
      home: home page
      contact: contact page
      privacy-policy: privacy policy page
      accessibility: accessibility page
      legal-notice: legal notice page
      cookie-policy: cookie policy page
      terms-of-service: terms of service page
      datasets: datasets catalog page
      applications: applications catalog page
      reuses: reuses catalog page
      event-catalog: events catalog page
      news-catalog: news catalog page

  fr:
    createPortal: Créer un portail
    noPortal: Vous n'avez pas encore configuré de portail.
    publicationRequested: Publication demandée par un contributeur
    published: Publié
    warning:
      title: Publication impossible tant que ces avertissements ne sont pas corrigés
      content: Le contenu de la page est vide
    standardPage:
      cannotUnpublishHome: Vous ne pouvez pas dépublier une page d'accueil. Vous pouvez seulement la remplacer par une autre page d'accueil.
      willReplace: 'Publier cette {pageType} sur ce portail remplacera la page "{pageTitle}" par celle-ci.'
    pageType:
      home: page d'accueil
      contact: page de contact
      privacy-policy: page de politique de confidentialité
      accessibility: page d'accessibilité
      legal-notice: page de mentions légales
      cookie-policy: page de politique de cookies
      terms-of-service: page de conditions générales d'utilisation
      datasets: page de catalogue de données
      applications: page de catalogue de visualisations
      reuses: page de catalogue de réutilisations
      event-catalog: page de catalogue d'événements
      news-catalog: page de catalogue d'actualités
</i18n>

<script setup lang="ts">
import type { Portal } from '#api/types/portal'
import type { Page } from '#api/types/page'
import type { PageMenu } from './page-edit-menu.vue'
import { getAccountRole } from '@data-fair/lib-vue/session'
import { getErrorMsg } from '@data-fair/lib-vue/ui-notif.js'

const { t } = useI18n()
const { departmentLabel } = useDisplayOwner()
const session = useSessionAuthenticated()
const { patchPage, page, pageUrl } = usePageStore()

type PartialPortal = Pick<Portal, '_id' | 'title' | 'ingress' | 'owner' | 'staging' | 'contributorDepartments'>
const portalsFetch = useFetch<{ results: PartialPortal[] }>($apiPath + '/portals', { query: { select: '_id,title,ingress,owner,staging,contributorDepartments', size: 10000 }, notifError: false })
const portals = computed(() => portalsFetch.data.value?.results)

// A user who is contrib/admin in a department listed in contributorDepartments inherits that role on the portal.
const portalRole = (portal: PartialPortal): string | null => {
  const role = getAccountRole(session.state, portal.owner)
  if (role) return role
  if (!portal.contributorDepartments?.length) return null
  for (const org of session.state.user.organizations) {
    if (org.id === portal.owner.id && org.department && portal.contributorDepartments.includes(org.department)) return org.role
  }
  return null
}

// Fetch all standard pages (home, contact, accessibility,...) to detect conflicts
const standardPagesFetch = useFetch<{ results: Pick<Page, '_id' | 'type' | 'portals' | 'config' | 'title'>[] }>($apiPath + '/pages', {
  query: { type: 'home,contact,accessibility,terms-of-service,legal-notice,privacy-policy,cookie-policy,datasets,applications,reuses,event-catalog,news-catalog', select: '_id,type,portals,config.title,title', size: 10000 }
})

// where the page sits in the menus of its portals, or of those that still link to it, for the portals the user can edit
const menusFetch = useFetch<{ results: PageMenu[] }>(() => page.value && ['generic', 'news', 'event'].includes(page.value.type) ? `${$apiPath}/pages/${page.value._id}/menus` : null)
const pageMenus = computed(() => Object.fromEntries((menusFetch.data.value?.results ?? []).map(menu => [menu._id, menu])))
watch([() => page.value?.portals, () => page.value?.requestedPortals], () => menusFetch.refresh())

const warnings = computed(() => {
  const warnings = []
  if (!page.value?.config.elements.length) warnings.push(t('warning.content'))
  return warnings
})

// Find existing page of the same type on a given portal
const getExistingPageOnPortal = (portal: PartialPortal) => {
  if (!page.value || !standardPagesFetch.data.value?.results) return null

  const currentPage = page.value
  return standardPagesFetch.data.value.results.find(p =>
    p._id !== currentPage._id &&
    p.type === currentPage.type &&
    p.portals.includes(portal._id)
  )
}

const isPublished = (portal: PartialPortal) => {
  if (!page.value) return
  return page.value.portals.includes(portal._id) || (portal.staging && page.value.requestedPortals.includes(portal._id))
}

const canPublish = (portal: PartialPortal) => {
  const role = portalRole(portal)
  if (role === 'contrib' && portal.staging) return true
  return role === 'admin'
}

// Check if unpublishing is allowed (cannot unpublish home page)
const canUnpublish = (portal: PartialPortal) => {
  if (!page.value) return true
  if (page.value.type === 'home' && isPublished(portal)) return false
  return true
}

const canRequestPublication = (portal: PartialPortal) => {
  const role = portalRole(portal)
  return role === 'contrib' || role === 'admin'
}

const togglePortals = (portal: PartialPortal) => {
  if (!page.value) return
  if (portal.staging) return toggleRequestedPortals(portal._id)
  const id = portal._id
  const portals = page.value.portals.includes(id) ? page.value.portals.filter(i => i !== id) : [...page.value.portals, id]
  patchPage.execute({ portals })
}

const toggleRequestedPortals = (id: string) => {
  if (!page.value) return
  const requestedPortals = page.value.requestedPortals.includes(id) ? page.value.requestedPortals.filter(i => i !== id) : [...page.value.requestedPortals, id]
  patchPage.execute({ requestedPortals })
}

const getPortalUrl = (portal: PartialPortal): string => {
  if (portal.ingress?.url) return portal.ingress.url
  return $uiConfig.portalUrlPattern.replace('{subdomain}', portal._id)
}

</script>
