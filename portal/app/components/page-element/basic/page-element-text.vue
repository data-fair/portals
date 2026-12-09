<!-- eslint-disable vue/no-v-html -->
<template>
  <content-unavailable
    v-if="unavailable"
    :class="marginClass"
  />
  <content-restricted
    v-else-if="restricted"
    :class="marginClass"
  />
  <p
    v-else-if="sourced && element.sourceField === 'summary'"
    :class="classes"
  >
    {{ resource?.summary }}
  </p>
  <div
    v-else
    :class="classes"
    style="overflow-wrap: break-word;"
    v-html="annotateLinks(sourced ? resource?.description : element._html)"
  />
</template>

<script setup lang="ts">
import type { TextElement } from '#api/types/page-elements/index.ts'
import { useElementSource } from '../../../composables/element-source'

const { element } = defineProps({
  element: { type: Object as () => TextElement, required: true }
})
const { annotateLinks } = useNavigationStore()
const { sourced, resource, unavailable, restricted } = useElementSource(() => element)

const marginClass = computed(() => element.mb !== 0 && `mb-${element.mb ?? 4}`)
const classes = computed(() => [marginClass.value, element.textAlign === 'center' && 'text-center', element.textAlign === 'justify' && 'text-justify'])
</script>
