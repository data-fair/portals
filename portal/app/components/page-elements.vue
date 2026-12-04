<template>
  <page-element
    v-for="(element, i) of elements"
    :key="i"
    :element="element"
    :context="{
      isRoot: root,
      index: i,
      parentLength: elements?.length || 0
    }"
  >
    <template #page-elements="{ elements: childrenElements }">
      <page-elements
        :model-value="childrenElements"
        :root="false"
      />
    </template>
  </page-element>
</template>

<script setup lang="ts">
import type { PageElement } from '#api/types/page-elements/index.ts'

withDefaults(defineProps<{ root?: boolean }>(), {
  root: true
})

const elements = defineModel<PageElement[]>()

// the blocks under this renderer are shown, not edited: the page editor lays some of them out its own way
// (a responsive grid as a list of its items), the read-only previews of a draft must not
provide('page-elements-read-only', true)

</script>
