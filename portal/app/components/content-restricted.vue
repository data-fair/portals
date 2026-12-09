<template>
  <frame-placeholder
    :height="height"
    :aspect-ratio="aspectRatio"
  >
    <v-sheet
      class="d-flex flex-column align-center justify-center ga-3 pa-4 flex-grow-1 text-center"
      rounded
      border
    >
      <v-icon
        :icon="mdiLockOutline"
        color="medium-emphasis"
      />
      <p class="text-body-medium text-medium-emphasis">
        {{ canLogin ? t('loginRequired') : t('unavailable') }}
      </p>
      <v-btn
        v-if="canLogin"
        :text="t('login')"
        color="primary"
        variant="flat"
        @click="!preview ? session.login() : null"
      />
    </v-sheet>
  </frame-placeholder>
</template>

<i18n lang="yaml">
  en:
    loginRequired: This content is reserved for logged-in users.
    unavailable: This content is not available.
    login: Log in
  fr:
    loginRequired: Ce contenu est réservé aux utilisateurs connectés.
    unavailable: Ce contenu n'est pas disponible.
    login: Se connecter
</i18n>

<script setup lang="ts">
import { mdiLockOutline } from '@mdi/js'

// Shown in place of a block whose dataset or visualization the visitor may not read, in the
// space the block would have taken (same height or ratio as its frame), so the layout holds.
const { height, aspectRatio } = defineProps<{ height?: string, aspectRatio?: string | boolean }>()

const { t } = useI18n()
const { portalConfig, preview } = usePortalStore()
const session = useSession()

// data-fair answers 403 to anonymous visitors too: logging in only helps one who is not logged in yet
const canLogin = computed(() => portalConfig.value.authentication !== 'none' && !session.user.value)
</script>
