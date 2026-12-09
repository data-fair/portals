<template>
  <!-- a sourced title the visitor may not read is not rendered, nor is its entry -->
  <v-list-item
    v-if="!restricted"
    :active="active"
  >
    <!-- text-wrap lets long titles wrap instead of being truncated (the portals_v1 regression) -->
    <v-list-item-title class="text-wrap">
      {{ resource?.title ?? section.title }}
    </v-list-item-title>
  </v-list-item>
</template>

<script setup lang="ts">
import type { PageConfig } from '#api/types/page'
import { useElementSource } from '../../composables/element-source'

const { section } = defineProps<{ section: NonNullable<PageConfig['_toc']>[number], active: boolean }>()

// same fetch as the title element itself (same key), so no extra request
const { resource, restricted } = useElementSource(() => section.source && section.sourceId ? { source: section.source, [section.source]: { id: section.sourceId } } : {})
</script>
