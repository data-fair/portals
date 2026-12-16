<template>
  <h1 class="d-sr-only">
    {{ t('notifications') }}
  </h1>

  <!-- synced on the root of events: its notifications and subscriptions pages link to each other -->
  <d-frame-wrapper
    :iframe-title="t('notifications')"
    src="/events/"
    sync-path="/me/"
    class="fill-height"
    resize="no"
  />
</template>

<i18n lang="yaml">
  en:
    notifications: Notifications
  fr:
    notifications: Notifications
</i18n>

<script setup lang="ts">
const { t } = useI18n()

useNavigationStore().setBreadcrumbs([{ title: t('notifications') }])
useHead({ title: t('notifications') })
</script>
