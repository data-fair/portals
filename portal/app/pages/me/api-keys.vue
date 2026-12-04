<template>
  <v-container max-width="600">
    <h1 class="text-headline-medium mt-4">
      <v-icon
        :icon="mdiCloudKey"
        size="large"
        color="primary"
        style="top:-2px"
      />
      {{ t('apiKeys') }}
    </h1>
    <p class="my-4">
      {{ t('apiKeysInfo') }}
    </p>
    <v-alert
      :text="t('apiKeysAlert')"
      type="info"
      variant="outlined"
    />
    <d-frame-wrapper
      :iframe-title="t('apiKeys')"
      :src="`/data-fair/embed/settings/${session.state.account.type}/${session.state.account.id}/api-keys?scopes=datasets`"
    />
  </v-container>
</template>

<i18n lang="yaml">
  en:
    apiKeys: API Keys
    apiKeysInfo: API keys are useful to access data by lifting some restrictions imposed to anonymous users or to exploit private data your account has access to.
    apiKeysAlert: For most simple uses on a public dataset an API key is not necessary.

  fr:
    apiKeys: Clés d'API
    apiKeysInfo: Les clés d'API sont utiles pour accéder aux données en levant certaines restrictions imposées aux utilisateurs anonymes ou pour exploiter des données privées auxquelles votre compte a accès.
    apiKeysAlert: Pour la plupart des usages simples sur un jeu de données public une clé d'API n'est pas nécessaire.
</i18n>

<script setup lang="ts">
import { mdiCloudKey } from '@mdi/js'
const session = useSessionAuthenticated()
const { t } = useI18n()
useNavigationStore().setBreadcrumbs([{ title: t('apiKeys') }])
useHead({ title: t('apiKeys') })
</script>
