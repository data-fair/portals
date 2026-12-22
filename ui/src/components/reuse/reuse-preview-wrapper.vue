<template>
  <portal-preview-provider>
    <reuse-preview
      v-if="reuseConfig"
      :reuse-config="reuseConfig"
      :slug="slug"
      :application-id="applicationId"
    />
  </portal-preview-provider>
</template>

<script setup lang="ts">
import type { ReuseConfig } from '#api/types/reuse-config'

const { reuseConfig, slug, applicationId } = defineProps<{
  reuseConfig: ReuseConfig
  slug: string
  applicationId?: string
}>()

</script>
