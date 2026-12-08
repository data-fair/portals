<template>
  <slot
    v-if="editing"
    :on-update="(newElements: PageElement[]) => ({ ...element, children: newElements })"
    :elements="element.children"
    :add-item-message="t('addBlock')"
    name="page-elements"
  />
  <v-row
    v-else
    :density="element.gutter === 'dense' ? 'comfortable' : undefined"
    :no-gutters="element.gutter === 'none'"
    :class="[element.mb !== 0 && `mb-${element.mb ?? 4}`, element.align === 'stretch' && 'align-stretch', element.centered && 'justify-center']"
  >
    <v-col
      v-for="(child, i) in element.children"
      :key="i"
      :cols="colsConfig.xs"
      :sm="colsConfig.sm"
      :md="colsConfig.md"
      :lg="colsConfig.lg"
      :class="element.align === 'stretch' ? 'd-flex flex-column' : (element.align && `align-self-${element.align}`)"
    >
      <slot
        :on-update="() => {}"
        :elements="[child]"
        :add-item-message="t('addBlock')"
        name="page-elements"
      />
    </v-col>
  </v-row>
</template>

<i18n lang="yaml">
  en:
    addBlock: Add a block to the grid
  fr:
    addBlock: Ajouter un bloc à la grille
</i18n>

<script setup lang="ts">
import type { PageElement, ResponsiveGridElement } from '#api/types/page-elements/index.ts'

// inheritAttrs:false silences the extraneous-attrs warning: the preview root is a
// fragment (slot) and the `context` attr passed by page-element cannot be inherited
defineOptions({ inheritAttrs: false })
const { element } = defineProps<{ element: ResponsiveGridElement }>()
const { preview } = usePortalStore()
// the page editor shows the items as a list to edit; every render of the page (the portal, the read-only
// previews of a draft in the manager) shows the columns
const editing = preview && !inject('page-elements-read-only', false)
const { t } = useI18n()

const colsConfig = computed(() => {
  const configs: Record<number, Record<string, number>> = {
    2: { xs: 12, sm: 12, md: 6, lg: 6 },
    3: { xs: 12, sm: 6, md: 6, lg: 4 },
    4: { xs: 12, sm: 4, md: 3, lg: 3 },
    6: { xs: 6, sm: 4, md: 3, lg: 2 }
  }
  return configs[element.columns || 2] || configs[2]!
})

</script>
