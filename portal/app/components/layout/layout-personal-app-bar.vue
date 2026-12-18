<template>
  <component
    :is="preview ? VToolbar : VAppBar"
    density="comfortable"
    flat
  >
    <!-- If mobile, show menu to open navigation drawer -->
    <v-btn
      v-if="$vuetify.display.smAndDown"
      :icon="personalDrawer ? mdiMenuOpen : mdiMenu"
      :title="t('openNavigationMenu')"
      :aria-expanded="personalDrawer"
      variant="text"
      aria-controls="personal-drawer"
      @click="personalDrawer = !personalDrawer"
    />
    <v-breadcrumbs :items="breadcrumbs" />

    <v-spacer />
    <theme-switcher :theme="portalConfig.theme" />

    <v-toolbar-items>
      <v-btn
        v-if="preview"
        :title="t('openNotificationList')"
        stacked
      >
        <v-badge
          :content="3"
          color="warning"
        >
          <v-icon :icon="mdiBell" />
        </v-badge>
      </v-btn>
      <df-notification-queue
        v-else
        events-url="/events"
        notifications-path="/me/notifications"
      />

      <div
        id="agent-chat-appbar"
        class="d-flex"
      />

      <!-- Personal Menu -->
      <layout-personal-menu personal />
    </v-toolbar-items>
  </component>
</template>

<i18n lang="yaml">
  en:
    openNavigationMenu: "Open navigation menu"
    openNotificationList: "Open notification list"
  fr:
    openNavigationMenu: "Ouvrir le menu de navigation"
    openNotificationList: "Ouvrir la liste des notifications"
</i18n>

<script setup lang="ts">
import { VToolbar, VAppBar } from 'vuetify/components'
import { DfNotificationQueue } from '@data-fair/lib-vuetify-events'
import { mdiBell, mdiMenu, mdiMenuOpen } from '@mdi/js'
import themeSwitcher from '@data-fair/lib-vuetify/theme-switcher.vue'

const { preview, portalConfig } = usePortalStore()
const { personalDrawer, breadcrumbs } = useNavigationStore()
const { t } = useI18n()

</script>
