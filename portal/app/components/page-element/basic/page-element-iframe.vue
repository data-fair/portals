<template>
  <d-frame-wrapper
    :class="element.mb !== 0 && `mb-${element.mb ?? 4}`"
    :iframe-title="element.title ? t('iframeTitle', { title: element.title }) : t('iframeNoTitle', { url: element.url })"
    :src="element.url"
    :scrolling="element.scroll ? 'yes' : 'no'"
    iframe-allow="fullscreen"
    aspect-ratio
  />
</template>

<i18n lang="yaml">
  en:
    iframeNoTitle: 'IFrame link: { url }'
    iframeTitle: 'IFrame - { title }'
  fr:
    iframeNoTitle: "Lien de l'iframe : { url }"
    iframeTitle: "IFrame - { title }"
</i18n>

<script setup lang="ts">
import type { IFrame } from '#api/types/page-elements/index.ts'

const { element } = defineProps<{ element: IFrame }>()
const { t } = useI18n()

</script>
