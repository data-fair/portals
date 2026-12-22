<template>
  <!--
    Accessibility (A11y) Logic:
      1. Banner Images: Considered decorative background, aria-hidden.
      2. Standard Images:
        - If 'isPresentation' is true: Purely decorative. Uses empty alt to be ignored by screen readers.
          (role="presentation" and aria-hidden="true" is redundant) => Ok for <img> but not for <v-img> tags.
        - Otherwise: Informative. Uses 'element.title' as the alternative text.
      3. Linked Images: Functional content. 'isPresentation' is incompatible here as links
        must have an accessible name.
      4. Zoomable Images: a button named after the image opens the enlarged image in a dialog.
      5. Legend: the image and its legend are grouped in <figure> / <figcaption>.
  -->
  <component
    :is="element.legend ? 'figure' : 'div'"
    v-if="src"
    :class="[
      'd-flex flex-column',
      !(framed && element.elevation) && 'overflow-hidden',
      alignClass,
      !preview && element.banner && context.isRoot ? 'banner-fluid' : '',
      !preview && element.banner && context.isRoot && context.index === 0 && !showTopBreadcrumbs && 'mt-n4',
      !preview && element.banner && context.isRoot && context.index === context.parentLength - 1 && 'mb-n4',
      element.mb !== 0 && `mb-${element.mb ?? 4}`
    ]"
  >
    <a
      v-if="!element.zoomable && !element.isPresentation && element.link && element.link?.type !== 'none' && isExternalLink(element.link)"
      :href="resolveLink(element.link)"
      :title="altLinkTitle"
      :target="newWindow ? '_blank' : undefined"
      :rel="linkRel(resolveLink(element.link), newWindow)"
      :class="['d-flex justify-center', (element.cover || element.banner) && 'w-100']"
    >
      <img
        ref="img"
        :alt="element.title"
        :style="imgStyle"
        :class="frameClass"
        :src="src"
        :fetchpriority="element.fetchPriority ? 'high' : undefined"
      >
    </a>
    <NuxtLink
      v-else-if="!element.zoomable && !element.isPresentation && element.link && element.link?.type !== 'none' && !isExternalLink(element.link)"
      :to="resolveLink(element.link)"
      :title="altLinkTitle"
      :target="newWindow ? '_blank' : undefined"
      :rel="linkRel(resolveLink(element.link), newWindow)"
      :class="['d-flex justify-center', (element.cover || element.banner) && 'w-100']"
    >
      <img
        ref="img"
        :alt="element.title"
        :style="imgStyle"
        :class="frameClass"
        :src="src"
        :fetchpriority="element.fetchPriority ? 'high' : undefined"
      >
    </NuxtLink>
    <v-dialog
      v-else-if="element.zoomable && zoomedSrc"
      v-model="zoomed"
      :aria-label="element.title || t('enlargedImage')"
      width="auto"
    >
      <template #activator="{ props: activatorProps }">
        <button
          v-bind="activatorProps"
          :aria-label="element.title ? t('zoomInTitle', { title: element.title }) : t('zoomIn')"
          :class="['zoom-btn d-flex justify-center', (element.cover || element.banner) && 'w-100']"
          type="button"
        >
          <img
            ref="img"
            :alt="element.title"
            :style="imgStyle"
            :class="frameClass"
            :src="src"
            :fetchpriority="element.fetchPriority ? 'high' : undefined"
          >
        </button>
      </template>
      <img
        :alt="element.title"
        :src="zoomedSrc"
        class="zoom-overlay-img"
        @click="zoomed = false"
      >
    </v-dialog>
    <img
      v-else
      ref="img"
      :alt="!element.isPresentation ? element.title : ''"
      :style="imgStyle"
      :class="frameClass"
      :src="src"
      :fetchpriority="element.fetchPriority ? 'high' : undefined"
    >
    <figcaption
      v-if="element.legend"
      class="text-center text-body-small font-italic mt-2"
    >
      {{ element.legend }}
    </figcaption>
  </component>
</template>

<i18n lang="yaml">
  en:
    newWindow: New window
    zoomIn: Enlarge the image
    zoomInTitle: 'Enlarge the image: {title}'
    enlargedImage: Enlarged image
  fr:
    newWindow: Nouvelle fenêtre
    zoomIn: Agrandir l'image
    zoomInTitle: "Agrandir l'image : {title}"
    enlargedImage: Image agrandie
</i18n>

<script setup lang="ts">
import type { ImageElement } from '#api/types/page-elements/index.ts'
import { useElementSize } from '@vueuse/core'
import { useDisplay } from 'vuetify'

const { element } = defineProps<{
  element: ImageElement
  context: {
    isRoot: boolean
    index: number
    parentLength: number
  }
}>()

const { t } = useI18n()
const imgEl = useTemplateRef('img')
const { width } = useElementSize(imgEl)
const { preview } = usePortalStore()
const getPageImageSrc = usePageImageSrc()
// If breadcrumbs are displayed and the banner is at the top, don't apply the negative margin.
const { showTopBreadcrumbs, isExternalLink, resolveLink, linkRel } = useNavigationStore()

const display = useDisplay()
const newWindow = computed(() => !!element.link && element.link.type !== 'none' && (element.link.target ?? element.link.type === 'external'))

const image = computed(() => {
  if (element.banner && element.wideImage) return element.wideImage
  if (!element.image) return
  return element.image
})

const src = computed(() => {
  if (element.url) return element.url
  if (!image.value) return
  return getPageImageSrc(image.value, width.value < 1280)
})

const zoomedSrc = computed(() => {
  if (element.url) return element.url
  if (!image.value) return
  return getPageImageSrc(image.value, display.mobile.value)
})

const zoomed = ref(false)

const alignClass = computed(() => {
  if (element.banner || element.cover) return 'align-center'
  return { left: 'align-start', center: 'align-center', right: 'align-end' }[element.alignment ?? 'center']
})

const imgStyle = computed(() => {
  const fit = `object-fit:${(element.cover || element.banner) ? 'cover' : 'contain'};`
  let dims = ''
  if (element.cover || element.banner) dims = `width:100%;height:${element.height ? `${element.height}px` : '100%'};`
  else if (element.fitWidth) dims = `max-width:100%;${element.height ? `max-height:${element.height}px;` : ''}`
  else if (element.height) dims = `height:${element.height}px;`
  return `${fit}${dims}`
})

const roundedClasses = { '0': 'rounded-0', default: 'rounded', lg: 'rounded-lg', xl: 'rounded-xl' }

// the frame options are only offered with fitWidth, a fixed-height image could crop its own frame
const framed = computed(() => element.fitWidth && !element.cover && !element.banner)

const frameClass = computed(() => {
  if (!framed.value) return []
  return [
    element.border && 'border',
    element.rounded && roundedClasses[element.rounded],
    element.elevation && `elevation-${element.elevation}`,
    element.backgroundColor && `bg-${element.backgroundColor}`
  ]
})

const altLinkTitle = computed(() => {
  if (!element.link || element.link.type === 'none') return ''
  let linkTitle = element.link?.title || element.title || ''
  if (newWindow.value) linkTitle += ' - ' + t('newWindow')
  return linkTitle
})

</script>

<style scoped>
.banner-fluid {
  width: 100vw;
  margin-left: calc(50% - 50vw);
}

figure {
  margin: 0;
}

.zoom-btn {
  padding: 0;
  border: none;
  background: none;
  cursor: zoom-in;
}

/* The zoomed image renders at its natural size: without these constraints,
   an image wider than the window overflows the dialog and gets clipped. */
.zoom-overlay-img {
  max-width: calc(100vw - 48px);
  max-height: calc(100vh - 48px);
  object-fit: contain;
  cursor: zoom-out;
}
</style>
