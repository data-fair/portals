<template>
  <v-row class="justify-center">
    <v-col class="text-center">
      <template v-if="statusCode === 404">
        <v-img
          v-if="portalConfig.errorImages?.notFound"
          :src="getErrorImageSrc('notFound')"
          style="max-height: 300px; margin: auto"
          alt=""
          aria-hidden="true"
        />
        <error-not-found
          v-else
          class="default-illustration"
        />
      </template>
      <template v-else-if="statusCode === 401 || statusCode === 403">
        <v-img
          v-if="portalConfig.errorImages?.forbidden"
          :src="getErrorImageSrc('forbidden')"
          style="max-height: 300px; margin: auto"
          alt=""
          aria-hidden="true"
        />
        <error-forbidden
          v-else
          class="default-illustration"
        />
      </template>
      <template v-else>
        <v-img
          v-if="portalConfig.errorImages?.fallback"
          :src="getErrorImageSrc('fallback')"
          style="max-height: 300px; margin: auto"
          alt=""
          aria-hidden="true"
        />
        <error-server
          v-else
          class="default-illustration"
        />
      </template>
      <component
        :is="headingTag"
        class="text-headline-small my-4"
      >
        {{ title }}
      </component>
      <nav-link
        :link="{
          ...(link ? link : { type: 'standard', subtype: 'home' }),
          title: link?.title ?? t('goToHome'),
          icon: { custom: mdiChevronLeft }
        }"
        :config="portalConfig.navLinksConfig"
      />
    </v-col>
  </v-row>
</template>

<i18n lang="yaml">
  en:
    notFound: The requested page does not exist.
    unauthorized: You must be logged in to access this page.
    forbidden: You do not have permission to access this page.
    error: An unexpected error has occurred.
    goToHome: Go to Home
    tabNotFound: Page not found
    tabUnauthorized: Authentication required
    tabForbidden: Access forbidden
    tabError: Error
  fr:
    notFound: La page demandée n'existe pas.
    unauthorized: Vous devez être authentifié pour accéder à cette page.
    forbidden: Vous n'avez pas les droits pour accéder à cette page.
    error: Une erreur indéterminée s'est produite.
    goToHome: Aller à l'accueil
    tabNotFound: Page introuvable
    tabUnauthorized: Authentification requise
    tabForbidden: Accès interdit
    tabError: Erreur
</i18n>

<script setup lang="ts">
import type { LinkItem } from '#api/types/portal/index.js'
import { mdiChevronLeft } from '@mdi/js'
import { useHead } from '@unhead/vue'

const props = defineProps<{
  statusCode: number
  title?: string
  link?: LinkItem
}>()

const { t } = useI18n()
const { portalConfig } = usePortalStore()
const getPortalImageSrc = usePortalImageSrc()
const event = useRequestEvent()
if (event) setResponseStatus(event, props.statusCode)

const defaultTitles: Record<number, string> = {
  404: t('notFound'),
  401: t('unauthorized'),
  403: t('forbidden')
}

const title = computed(() => props.title || defaultTitles[props.statusCode] || t('error'))
const headingTag = computed(() => ((portalConfig.value.header?.show ?? true) && (portalConfig.value.header?.showTitle ?? true)) ? 'h2' : 'h1')

// Distinct document title per error type (RGAA 8.6). Registered after the page's
// own usePageSeo so it wins over the generic page title.
const tabTitles: Record<number, string> = {
  404: t('tabNotFound'),
  401: t('tabUnauthorized'),
  403: t('tabForbidden')
}
useHead({ title: () => (tabTitles[props.statusCode] || t('tabError')) + ' - ' + portalConfig.value.title })

const getErrorImageSrc = (type: 'notFound' | 'forbidden' | 'fallback') => {
  const image = portalConfig.value.errorImages?.[type]
  if (!image) return ''
  return getPortalImageSrc(image, false)
}
</script>

<style scoped>
.default-illustration {
  max-width: 100%;
  height: auto;
  max-height: 300px;
}
</style>
