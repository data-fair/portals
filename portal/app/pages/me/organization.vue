<template>
  <h1 class="d-sr-only">
    {{ t('organization') }}
  </h1>

  <!-- TODO: Add main redirect ? -->
  <d-frame-wrapper
    :iframe-title="t('organization')"
    :src="`/simple-directory/organization/${session.account.value.id}?redirect=${encodeURIComponent(origin + '/me/account')}&main_redirect=${encodeURIComponent(origin + '/data-fair')}`"
    class="fill-height"
    resize="no"
  />
</template>

<i18n lang="yaml">
  en:
    organization: My organization
  fr:
    organization: Mon organisation
</i18n>

<script setup lang="ts">
const session = useSessionAuthenticated()
const { origin } = useRequestURL()
const { t } = useI18n()
useNavigationStore().setBreadcrumbs([{ title: t('organization') }])
useHead({ title: t('organization') })
</script>
