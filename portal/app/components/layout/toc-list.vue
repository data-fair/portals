<template>
  <v-list
    bg-color="transparent"
    density="compact"
    color="primary"
    class="py-2"
    nav
  >
    <v-list-subheader>{{ t('tableOfContents') }}</v-list-subheader>

    <toc-section
      v-for="section in sections"
      :key="section.id"
      :section="section"
      :active="activeId === section.id"
      @click="emit('select', section.id)"
    />
  </v-list>
</template>

<i18n lang="yaml">
en:
  tableOfContents: Table of contents
fr:
  tableOfContents: Sommaire
</i18n>

<script setup lang="ts">
import type { PageConfig } from '#api/types/page'

type TocSection = NonNullable<PageConfig['_toc']>[number]

defineProps<{ sections: TocSection[], activeId: string | null }>()
const emit = defineEmits<{ select: [id: string] }>()

const { t } = useI18n({ useScope: 'local' })
</script>
