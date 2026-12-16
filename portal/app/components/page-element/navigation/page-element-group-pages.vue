<template>
  <div :class="element.mb !== 0 && `mb-${element.mb ?? 4}`">
    <v-row v-if="element.display === 'cards'">
      <v-col
        v-for="page of pages"
        :key="page._id"
        cols="12"
        sm="6"
        md="4"
      >
        <v-card
          :to="preview ? undefined : page.path"
          class="h-100"
        >
          <v-card-title
            tag="h3"
            class="text-title-medium text-wrap"
          >
            {{ page.title }}
          </v-card-title>
          <v-card-text v-if="page.description">
            {{ page.description }}
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
    <ul
      v-else
      class="pl-6"
    >
      <li
        v-for="page of pages"
        :key="page._id"
        class="mb-2"
      >
        <span v-if="preview">{{ page.title }}</span>
        <nuxt-link
          v-else
          :to="page.path"
        >
          {{ page.title }}
        </nuxt-link>
      </li>
    </ul>
    <p
      v-if="pages && !pages.length"
      class="text-medium-emphasis"
    >
      {{ t('empty') }}
    </p>
  </div>
</template>

<i18n lang="yaml">
  en:
    empty: No page in this group yet.
    example: Page {n} of the group
  fr:
    empty: Aucune page dans ce groupe pour l'instant.
    example: Page {n} du groupe
</i18n>

<script setup lang="ts">
import type { GroupPagesElement } from '#api/types/page-elements/index.ts'

type GroupPage = { _id: string, title: string, path: string, description?: string }

const { element } = defineProps<{ element: GroupPagesElement }>()
const { preview } = usePortalStore()
const { t } = useI18n()

let pages: Ref<GroupPage[] | null | undefined>
if (!preview) {
  const pagesFetch = useFetch<GroupPage[]>(() => `/portal/api/group-pages/${element.group?._id}`, {
    query: computed(() => ({ sort: element.sort, max: element.max })),
    immediate: !!element.group?._id
  })
  pages = pagesFetch.data
} else {
  // the manager preview shows the layout with placeholder pages
  pages = computed(() => Array.from({ length: Math.min(element.max ?? 3, 3) }, (_, i) => ({ _id: String(i), title: t('example', { n: i + 1 }), path: '#' })))
}
</script>
