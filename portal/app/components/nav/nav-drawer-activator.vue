<template>
  <v-toolbar-items>
    <!-- active: Vuetify tints activators from [aria-haspopup=menu][aria-expanded=true],
         which this one drops (it controls a navigation, not a menu) -->
    <v-btn
      :title="t('openNavigationMenu')"
      :icon="drawer ? mdiMenuOpen : mdiMenu"
      :active="drawer"
      :aria-expanded="drawer"
      variant="text"
      aria-controls="nav-drawer"
      stacked
      @click="drawer = !drawer"
    />
  </v-toolbar-items>
</template>

<i18n lang="yaml">
  en:
    openNavigationMenu: "Open navigation menu"
  fr:
    openNavigationMenu: "Ouvrir le menu de navigation"
</i18n>

<script setup lang="ts">
import { mdiMenu, mdiMenuOpen } from '@mdi/js'

const { t } = useI18n()
const { drawer } = useNavigationStore()

</script>
