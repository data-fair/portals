<template>
  <!--
    div: Background color always full width
    fluid: for compatibility, default to true (even if undefined).
           It is only false when explicitly set to false.
  -->
  <div
    :class="navBarConfig.color && `bg-${navBarConfig.color}`"
    class="w-100 h-100"
  >
    <v-container
      :fluid="navBarConfig.fluid !== false"
      :class="{ 'px-4': navBarConfig.fluid === false }"
      class="pa-0 h-100"
    >
      <v-row
        class="h-100 flex-nowrap align-center"
        no-gutters
      >
        <layout-header-logo
          v-if="logo"
          :height="(appBarHeight || 64) - 10"
          :link="navBarConfig.logoLink"
          :logo="logo"
          :class="navBarConfig.fluid !== false ? 'pl-4' : undefined"
        />

        <nav-tabs-or-drawer
          :navigation="portalConfig.menu.children"
          :nav-bar-config="navBarConfig"
        />

        <v-spacer />

        <!-- before the authentication block: the theme is a visitor preference,
             available even on a portal without accounts -->
        <theme-switcher :theme="portalConfig.theme" />

        <v-toolbar-items>
          <v-btn
            v-if="portalConfig.authentication !== 'none' && preview"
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
            v-else-if="portalConfig.authentication !== 'none'"
            events-url="/events"
            notifications-path="/me/notifications"
          />
          <div
            id="agent-chat-appbar"
            class="d-flex"
          />
          <layout-personal-menu
            v-if="portalConfig.authentication !== 'none'"
            :login-color="navBarConfig.loginColor"
            :nav-bar-color="navBarConfig.color"
          />
        </v-toolbar-items>
      </v-row>
    </v-container>
  </div>
</template>

<i18n lang="yaml">
  en:
    openNotificationList: "Open notification list"
  fr:
    openNotificationList: "Ouvrir la liste des notifications"
</i18n>

<script setup lang="ts">
import type { NavBar } from '#api/types/portal-config'
import { DfNotificationQueue } from '@data-fair/lib-vuetify-events'
import { useDisplay } from 'vuetify'
import { useElementSize } from '@vueuse/core'
import { mdiBell } from '@mdi/js'
import themeSwitcher from '@data-fair/lib-vuetify/theme-switcher.vue'

const { navBarConfig } = defineProps<{
  navBarConfig: NavBar
}>()

const { portalConfig, preview } = usePortalStore()
const display = useDisplay()
const { t } = useI18n()
const themedLogo = useThemedLogo()

const appBarRef = ref()
const { height: appBarHeight } = useElementSize(appBarRef)

const logo = computed(() => {
  const logoType = navBarConfig.logoType ?? 'hidden'
  if (logoType !== 'hidden' && display.xs.value) {
    if (navBarConfig.logoMobile) return navBarConfig.logoMobile
    else return null
  } else if (logoType === 'local' && navBarConfig.logo) {
    return navBarConfig.logo
  } else if (logoType === 'default' && portalConfig.value.logo) {
    return themedLogo(portalConfig.value.logo, portalConfig.value.logoDark)
  }
  return null
})

</script>
