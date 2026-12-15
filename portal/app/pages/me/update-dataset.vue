<template>
  <h1 class="d-sr-only">
    {{ t('contribute') }}
  </h1>

  <d-frame-wrapper
    :iframe-title="t('contribute')"
    :src="`/data-fair/embed/workflow/update-dataset?publicationSite=data-fair-portals:${portal._id}&owner=${portalOwner}`"
    class="fill-height"
    resize="no"
    sync-params="updated"
  />
</template>

<i18n lang="yaml">
  en:
    contribute: Contribute
  fr:
    contribute: Contribuer
</i18n>

<script setup lang="ts">

const { t } = useI18n()
const { portal } = usePortalStore()
const portalOwner = computed(() => {
  let owner = `${portal.value.owner.type}:${portal.value.owner.id}`
  if (portal.value.owner.department) owner += `:${portal.value.owner.department}`
  return owner
})

useNavigationStore().setBreadcrumbs([{ title: t('contribute') }])
useHead({ title: t('contribute') })
</script>
