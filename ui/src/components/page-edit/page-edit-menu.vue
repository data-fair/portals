<template>
  <v-alert
    v-if="!menu.published"
    class="mt-2"
    density="compact"
    type="warning"
    variant="outlined"
  >
    {{ t('unpublishedInMenu') }}
    <custom-router-link
      :to="`/portals/${menu._id}`"
      class="ml-2"
      style="text-decoration: underline;"
    >
      {{ t('editMenu') }}
    </custom-router-link>
  </v-alert>
  <p
    v-else
    class="text-body-medium mt-2"
  >
    <template v-if="menu.placements.length">
      {{ t('inMenu') }}
      <template
        v-for="(placement, i) of menu.placements"
        :key="i"
      >
        <span v-if="i">, </span>
        <strong>{{ placementLabel(placement) }}</strong>
      </template>
    </template>
    <template v-else-if="menu.rootPage">
      {{ t('throughRootPage', { title: menu.rootPage.title }) }}
      <template
        v-for="(placement, i) of menu.rootPage.placements"
        :key="i"
      >
        <span v-if="i">, </span>
        <strong>{{ placementLabel(placement, menu.rootPage.title) }}</strong>
      </template>
    </template>
    <template v-else>
      {{ t('notInMenu') }}
    </template>
    <custom-router-link
      :to="`/portals/${menu._id}`"
      class="ml-2 text-primary"
      style="text-decoration: underline;"
    >
      {{ t('editMenu') }}
    </custom-router-link>
  </p>
</template>

<i18n lang="yaml">
  en:
    editMenu: Edit the menu of this portal
    groupPages: '{submenu}, through the pages of its group'
    header: header page of {submenu}
    hiddenSuffix: hidden
    inMenu: 'In the menu:'
    notInMenu: This page is not in the menu of this portal.
    throughRootPage: 'Outside of the menu, under the root page of its group:'
    unpublishedInMenu: This page is no longer published on this portal, but its menu still links to it.
  fr:
    editMenu: Modifier le menu de ce portail
    groupPages: '{submenu}, par les pages de son groupe'
    header: page d'en-tête de {submenu}
    hiddenSuffix: masquée
    inMenu: 'Dans le menu :'
    notInMenu: Cette page n'apparaît pas dans le menu de ce portail.
    throughRootPage: 'Hors menu, sous la page racine de son groupe :'
    unpublishedInMenu: La page n'est plus publiée sur ce portail, mais elle est encore référencée dans son menu.
</i18n>

<script setup lang="ts">
type Placement = { submenu?: string, title?: string, hidden: boolean, header?: boolean, groupPages?: boolean }

export type PageMenu = {
  _id: string
  published: boolean
  placements: Placement[]
  rootPage?: { title: string, placements: Placement[] }
}

const { menu, pageTitle } = defineProps<{ menu: PageMenu, pageTitle: string }>()

const { t } = useI18n()

const placementLabel = (placement: Placement, title = pageTitle) => {
  const parts = []
  if (placement.groupPages) parts.push(t('groupPages', { submenu: placement.submenu }))
  else if (placement.header) parts.push(t('header', { submenu: placement.submenu }))
  else parts.push([placement.submenu, placement.title || title].filter(Boolean).join(' › '))
  if (placement.hidden) parts.push(`(${t('hiddenSuffix')})`)
  return parts.join(' ')
}
</script>
