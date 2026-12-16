<template>
  <v-container max-width="600">
    <h1 class="text-headline-medium mt-4">
      <v-icon
        :icon="mdiBellCircle"
        size="large"
        color="primary"
        style="top:-2px"
      />
      {{ t('manageNotifications') }}
    </h1>
    <p class="my-4">
      {{ t('notificationsInfo') }}
    </p>
    <v-alert
      :text="t('notificationsAlert')"
      type="info"
      variant="outlined"
    />
    <d-frame-wrapper
      :iframe-title="t('manageNotifications')"
      :src="notifyUrl"
    />
    <p class="my-4">
      {{ t('devicesInfo') }}
    </p>
    <d-frame-wrapper
      :iframe-title="t('devices')"
      src="/events/embed/devices"
    />
  </v-container>
</template>

<i18n lang="yaml">
  en:
    devices: Devices configured
    devicesInfo: Devices configured to receive your notifications
    manageNotifications: Manage my notifications
    notificationsInfo: You can configure here global notifications on this data portal.
    notificationsAlert: For targeted notifications on datasets visit their individual pages and click the bell.
    datasetPublished: 'New dataset on {portal}'
    datasetPublishedTopic: 'New dataset in the topic {topic} on {portal}'
  fr:
    devices: Appareils configurés
    devicesInfo: Appareils configurés pour recevoir vos notifications
    manageNotifications: Gérer mes notifications
    notificationsInfo: Vous pouvez configurer ici des notifications globales sur ce portail de données.
    notificationsAlert: Pour des notifications ciblées sur des jeux de données visitez leurs pages individuelles et cliquez sur la cloche.
    datasetPublished: 'Nouveau jeu de données sur {portal}'
    datasetPublishedTopic: 'Nouveau jeu de données dans la thématique {topic} sur {portal}'
</i18n>

<script setup lang="ts">
import { mdiBellCircle } from '@mdi/js'

const { t } = useI18n()
const { portal, portalConfig } = usePortalStore()

const notifyUrl = computed(() => {
  if (!topics.value) return
  const keys = [`data-fair:dataset-published:data-fair-portals:${portal.value._id}`]
  const titles = [t('datasetPublished', { portal: portalConfig.value.title })]
  for (const topic of topics.value) {
    keys.push(`data-fair:dataset-published-topic:data-fair-portals:${portal.value._id}:${topic.value.id}`)
    titles.push(t('datasetPublishedTopic', { topic: topic.value.title, portal: portalConfig.value.title }))
  }
  const icon = `/simple-directory/api/avatars/${portal.value.owner.type}/${portal.value.owner.id}/avatar.png`
  const urlTemplate = '/datasets/{id}'
  let sender = `${portal.value.owner.type}:${portal.value.owner.id}`
  if (portal.value.owner.department) sender += ':' + portal.value.owner.department
  return `/events/embed/subscribe?key=${encodeURIComponent(keys.join(','))}&title=${encodeURIComponent(titles.join(','))}&icon=${encodeURIComponent(icon)}&url-template=${encodeURIComponent(urlTemplate)}&sender=${encodeURIComponent(sender)}&outputs=auto`
})

const topicsFetch = useLocalFetch<{ results: [], count: number, facets: { topics: { count: string, value: { id: string, title: string } }[] } }>(
  '/data-fair/api/v1/catalog/datasets',
  {
    query: {
      facets: 'topics',
      mine: true,
      size: 0
    }
  })
const topics = computed(() => topicsFetch.data.value?.facets.topics || [])

useNavigationStore().setBreadcrumbs([{ title: t('manageNotifications') }])
useHead({ title: t('manageNotifications') })
</script>
