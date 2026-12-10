<template>
  <p class="text-body-medium mt-2">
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
    <template v-else>
      {{ t('notInMenu') }}
    </template>
    <router-link
      :to="`/portals/${menu._id}`"
      class="ml-2"
    >
      {{ t('editMenu') }}
    </router-link>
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
  fr:
    editMenu: Modifier le menu de ce portail
    groupPages: '{submenu}, par les pages de son groupe'
    header: page d'en-tête de {submenu}
    hiddenSuffix: masquée
    inMenu: 'Dans le menu :'
    notInMenu: Cette page n'apparaît pas dans le menu de ce portail.
</i18n>

<script setup lang="ts">
export type PageMenu = {
  _id: string
  placements: { submenu?: string, title?: string, hidden: boolean, header?: boolean, groupPages?: boolean }[]
}

const { menu, pageTitle } = defineProps<{ menu: PageMenu, pageTitle: string }>()

const { t } = useI18n()

const placementLabel = (placement: PageMenu['placements'][number]) => {
  const parts = []
  if (placement.groupPages) parts.push(t('groupPages', { submenu: placement.submenu }))
  else if (placement.header) parts.push(t('header', { submenu: placement.submenu }))
  else parts.push([placement.submenu, placement.title || pageTitle].filter(Boolean).join(' › '))
  if (placement.hidden) parts.push(`(${t('hiddenSuffix')})`)
  return parts.join(' ')
}
</script>
