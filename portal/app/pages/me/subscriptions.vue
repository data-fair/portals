<template>
  <h1 class="d-sr-only">
    {{ t('subscriptions') }}
  </h1>

  <!-- synced on the root of events: its notifications and subscriptions pages link to each other -->
  <d-frame-wrapper
    :iframe-title="t('subscriptions')"
    src="/events/"
    sync-path="/me/"
    class="fill-height"
    resize="no"
  />
</template>

<i18n lang="yaml">
  en:
    notifications: Notifications
    subscriptions: My notification subscriptions
  fr:
    notifications: Notifications
    subscriptions: Mes abonnements aux notifications
</i18n>

<script setup lang="ts">
const { t } = useI18n()

useNavigationStore().setBreadcrumbs([{ title: t('notifications'), to: '/me/notifications' }, { title: t('subscriptions') }])
useHead({ title: t('subscriptions') })
</script>
