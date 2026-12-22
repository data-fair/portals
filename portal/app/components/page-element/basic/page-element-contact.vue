<template>
  <div :class="element.mb !== 0 && `mb-${element.mb ?? 4}`">
    <v-row>
      <v-col v-if="!tokenFetch?.error.value">
        <v-defaults-provider
          :defaults="{
            VTextField: { rounded: element.rounded ? `${element.rounded} b-0` : undefined },
            VTextarea: { rounded: element.rounded ? `${element.rounded} b-0` : undefined, autoGrow: true },
            VSelect: { rounded: element.rounded ? `${element.rounded} b-0` : undefined },
            VAutocomplete: { rounded: element.rounded ? `${element.rounded} b-0` : undefined },
          }"
        >
          <v-form
            ref="formRef"
            v-model="valid"
            @submit.prevent="submitContact"
          >
            <v-text-field
              v-model="message.from"
              :label="t('email')"
              :rules="[rules.required(), rules.email()]"
              aria-required="true"
              type="email"
              autocomplete="email"
            />

            <!-- Additional fields -->
            <template v-if="element.additionalFields && element.additionalFields.length">
              <template
                v-for="(field, index) in element.additionalFields"
                :key="index"
              >
                <!-- Text field -->
                <v-text-field
                  v-if="field.type === 'text'"
                  v-model="additionalData[index]"
                  :label="field.label"
                  :rules="field.required ? [rules.required()] : []"
                  :clearable="!field.required"
                  :aria-required="field.required ? 'true' : undefined"
                />

                <!-- Select field -->
                <v-select
                  v-else-if="field.type === 'select'"
                  v-model="additionalData[index]"
                  :label="field.label"
                  :items="field.options || []"
                  :rules="field.required ? [rules.required(), ...(field.multiple ? [rules.minLength(1)] : [])] : []"
                  :aria-required="field.required ? 'true' : undefined"
                  :multiple="field.multiple"
                  :clearable="!field.required"
                />

                <!-- Dataset select -->
                <v-autocomplete
                  v-else-if="field.type === 'dataset'"
                  v-model="additionalData[index]"
                  :label="field.label || t('dataset')"
                  :items="datasetsFetch?.data.value?.results ?? []"
                  :loading="datasetsFetch?.status.value === 'pending'"
                  :rules="field.required ? [rules.required()] : []"
                  :clearable="!field.required"
                  :aria-required="field.required ? 'true' : undefined"
                  item-title="title"
                  item-value="id"
                />

                <!-- Application select -->
                <v-autocomplete
                  v-else-if="field.type === 'application'"
                  v-model="additionalData[index]"
                  :label="field.label || t('applications')"
                  :items="applicationsFetch?.data.value?.results ?? []"
                  :loading="applicationsFetch?.status.value === 'pending'"
                  :rules="field.required ? [rules.required()] : []"
                  :clearable="!field.required"
                  :aria-required="field.required ? 'true' : undefined"
                  item-title="title"
                  item-value="id"
                />
              </template>
            </template>

            <!-- Not show only if explicitly false -->
            <v-text-field
              v-if="element.defaultFields?.enableSubject !== false"
              v-model="message.subject"
              :label="t('subject')"
              :rules="subjectRules"
              :aria-required="element.defaultFields?.requiredSubject !== false ? 'true' : undefined"
              :counter="150"
            />
            <v-textarea
              v-if="element.defaultFields?.enableMessage !== false"
              v-model="message.text"
              :label="t('message')"
              :rules="messageRules"
              :aria-required="element.defaultFields?.requiredMessage !== false ? 'true' : undefined"
              :counter="msgMaxLength > 0 ? msgMaxLength : undefined"
            />

            <!-- Send button -->
            <div class="d-flex justify-center">
              <v-hover v-slot="{ isHovering, props: hoverProps }">
                <v-btn
                  v-bind="hoverProps"
                  :color="btnHover.color(isHovering, buttonConfig?.color)"
                  :density="buttonConfig?.density ?? portalConfig.defaults?.density ?? 'comfortable'"
                  :elevation="btnHover.elevation(isHovering, buttonConfig?.elevation ?? portalConfig.defaults?.elevation)"
                  :rounded="buttonConfig?.rounded ?? portalConfig.defaults?.rounded"
                  :variant="valid ? (buttonConfig?.variant !== 'default' ? buttonConfig?.variant : undefined) : 'tonal'"
                  :class="{ 'text-uppercase': buttonConfig?.uppercase ?? true }"
                  :style="btnHover.style(isHovering)"
                  :text="t('send')"
                  :loading="sendMessage.loading.value"
                  type="submit"
                >
                  <template
                    v-if="buttonConfig?.showIcon ?? true"
                    #prepend
                  >
                    <v-icon :icon="mdiSend" />
                  </template>
                </v-btn>
              </v-hover>
            </div>
          </v-form>
        </v-defaults-provider>
      </v-col>
      <v-col
        v-if="element.showInfo || element.showSocial"
        :cols="12"
        :md="4"
      >
        <v-card
          :elevation="element.elevation"
          :rounded="element.rounded"
        >
          <v-card-text>
            <template v-if="element.showInfo">
              <div
                v-if="portalConfig.contactInformations.infos_html"
                v-html="/*eslint-disable-line vue/no-v-html*/annotateLinks(portalConfig.contactInformations.infos_html)"
              />
              <v-divider
                v-if="portalConfig.contactInformations.infos_html && (portalConfig.contactInformations.phone || portalConfig.contactInformations.website)"
                class="my-2"
              />

              <v-list-item
                v-if="portalConfig.contactInformations.phone"
                :prepend-icon="mdiPhone"
                :aria-label="t('phoneAriaLabel', { value: portalConfig.contactInformations.phoneLabel || portalConfig.contactInformations.phone })"
                :href="`tel:${portalConfig.contactInformations.phone.replace(/\s/g, '')}`"
              >
                {{ portalConfig.contactInformations.phoneLabel || portalConfig.contactInformations.phone }}
              </v-list-item>
              <v-list-item
                v-if="portalConfig.contactInformations.website"
                ref="websiteItem"
                :prepend-icon="mdiWeb"
                :title="portalConfig.contactInformations.websiteLabel || portalConfig.contactInformations.website"
                :href="portalConfig.contactInformations.website"
                :rel="linkRel(portalConfig.contactInformations.website, true)"
                target="_blank"
              />
            </template>

            <template v-if="element.showSocial && Object.keys(portalConfig.socialLinks).length">
              <v-divider
                v-if="element.showInfo"
                class="my-2"
              />
              <p class="text-body-small">
                {{ t('socialMedia') }}
              </p>
              <social-links :links="portalConfig.socialLinks" />
            </template>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </div>
</template>

<i18n lang="yaml">
  en:
    applications: 'Application'
    dataset: 'Dataset'
    email: 'Email'
    message: 'Message'
    messageSent: 'Message sent!'
    messageBody: 'Message body:'
    newWindow: 'New window'
    phoneAriaLabel: 'Phone: {value}'
    send: 'Send'
    socialMedia: 'Find us on social media'
    subject: 'Subject'

  fr:
    applications: 'Visualisation'
    dataset: 'Jeu de données'
    email: 'Email'
    message: 'Message'
    messageSent: 'Message envoyé !'
    messageBody: 'Corps du message :'
    newWindow: 'Nouvelle fenêtre'
    phoneAriaLabel: 'Téléphone : {value}'
    send: 'Envoyer'
    socialMedia: 'Retrouvez-nous sur les réseaux sociaux'
    subject: 'Sujet'

</i18n>

<script setup lang="ts">
import type { ContactElement } from '#api/types/page-elements/index.ts'
import { useRules } from 'vuetify'
import { useAsyncAction } from '@data-fair/lib-vue/async-action.js'
import microTemplate from '@data-fair/lib-utils/micro-template.js'
import { mdiPhone, mdiWeb, mdiSend } from '@mdi/js'

const { element } = defineProps<{ element: ContactElement }>()
const rules = useRules() // https://vuetifyjs.com/en/features/rules/
const { t } = useI18n()
const { portal, portalConfig, preview } = usePortalStore()
const { linkRel, annotateLinks } = useNavigationStore()
const url = !preview ? useRequestURL() : null

// v-bind:title.attr causes SSR hydration mismatch with Vuetify 4
const websiteItem = useTemplateRef('websiteItem')
watchEffect(() => {
  const el = websiteItem.value?.$el
  if (!el) return
  const title = (portalConfig.value.contactInformations.websiteLabel || portalConfig.value.contactInformations.website) + ' - ' + t('newWindow')
  el.setAttribute('title', title)
})

const formRef = ref()
const newMessage = { from: '', subject: '', text: '' }
const valid = ref(false)
const message = ref({ ...newMessage })

const buttonConfig = computed(() => (!(element.sendButton?.usePortalConfig ?? true) && element.sendButton?.config) ? element.sendButton?.config : portalConfig.value.navLinksConfig)

const btnHover = useButtonHover(() => buttonConfig.value)

// Default fields config
const msgMinLength = computed(() => {
  const v = element.defaultFields?.messageMinLength ?? 50
  return v === -1 ? 0 : v
})
const msgMaxLength = computed(() => {
  const v = element.defaultFields?.messageMaxLength ?? 2000
  return v === -1 ? 0 : v
})
const subjectRules = computed(() => {
  const r = [rules.minLength(10), rules.maxLength(150)]
  if (element.defaultFields?.requiredSubject !== false) r.push(rules.required())
  return r
})
const messageRules = computed(() => {
  const r = []
  if (element.defaultFields?.requiredMessage !== false) r.push(rules.required())
  if (msgMinLength.value > 0) r.push(rules.minLength(msgMinLength.value))
  if (msgMaxLength.value > 0) r.push(rules.maxLength(msgMaxLength.value))
  return r
})

// Additional fields data
const additionalData = ref<Record<number, string | string[] | undefined>>({})

// Fetch datasets if needed
type DatasetsFetchResult = { results: { id: string, title: string }[] }
let datasetsFetch: ReturnType<typeof useLocalFetch<DatasetsFetchResult>> | undefined
if (element.additionalFields?.some(field => field.type === 'dataset') && !preview) {
  datasetsFetch = useLocalFetch<DatasetsFetchResult>(
    '/data-fair/api/v1/catalog/datasets',
    {
      query: {
        select: 'id,title',
        size: 10000
      },
      watch: false
    }
  )
} else {
  // @ts-expect-error Mock datasets for preview mode
  datasetsFetch = {
    data: ref({
      results: [
        { id: 'dataset-1', title: 'Lorem ipsum 1' },
        { id: 'dataset-2', title: 'Lorem ipsum 2' },
        { id: 'dataset-3', title: 'Lorem ipsum 3' }
      ]
    }),
    status: ref('success')
  }
}

// Fetch applications if needed
type ApplicationsFetchResult = { results: { id: string, title: string }[] }
let applicationsFetch: ReturnType<typeof useLocalFetch<ApplicationsFetchResult>> | undefined
if (element.additionalFields?.some(field => field.type === 'application') && !preview) {
  applicationsFetch = useLocalFetch<ApplicationsFetchResult>(
    '/data-fair/api/v1/applications',
    {
      query: {
        select: 'id,title',
        size: 1000,
        publicationSites: 'data-fair-portals:' + portal.value._id,
      },
      watch: false
    }
  )
} else {
  // @ts-expect-error Mock applications for preview mode
  applicationsFetch = {
    data: ref({
      results: [
        { id: 'app-1', title: 'Lorem ipsum 1' },
        { id: 'app-2', title: 'Lorem ipsum 2' },
        { id: 'app-3', title: 'Lorem ipsum 3' }
      ]
    }),
    status: ref('success')
  }
}

let tokenFetch: ReturnType<typeof useLocalFetch> | undefined
if (!preview) {
  // server: false, the token must be fetched by the browser so that the notBefore anti-spam delay
  // applies to the actual visitor and so that SSR traffic does not trip the per-IP auth rate limit
  tokenFetch = useLocalFetch('/simple-directory/api/auth/anonymous-action', { watch: false, server: false })
}

const sendMessage = useAsyncAction(async () => {
  if (!valid.value || tokenFetch?.error.value || !tokenFetch?.data.value) return

  // Build template params from all form fields
  const messageTextHtml = (message.value.text || '').replace(/\r?\n/g, '<br>')
  const templateParams: Record<string, string> = {
    from: message.value.from,
    subject: message.value.subject || '',
    message: messageTextHtml,
    portalName: portalConfig.value.title || '',
    portalDomain: url?.hostname || ''
  }

  // Add additional field values by their key
  if (element.additionalFields) {
    element.additionalFields.forEach((field, index) => {
      const value = additionalData.value[index]
      if (value !== undefined && value !== null && value !== '') {
        const formattedValue = Array.isArray(value) ? value.join(', ') : String(value)
        if (field.key) {
          templateParams[field.key] = formattedValue
        }
      }
    })
  }

  // Format subject using template or fallback to raw subject
  const formattedSubject = element.subjectTemplate
    ? microTemplate(element.subjectTemplate, templateParams)
    : message.value.subject || t('subject')

  // Format body using template + markdown, or fallback to legacy format
  let formattedBody: string = ''
  if (element.bodyTemplate_html) {
    formattedBody += microTemplate(element.bodyTemplate_html, templateParams)
  } else {
    // Legacy format: additional fields as bold labels + message text
    const additionalFieldsItems: string[] = []
    if (element.additionalFields) {
      element.additionalFields.forEach((field, index) => {
        const value = additionalData.value[index]
        if (value !== undefined && value !== null && value !== '') {
          let label = field.label
          if (!label) {
            if (field.type === 'dataset') label = t('dataset')
            else if (field.type === 'application') label = t('applications')
            else label = `field_${index}`
          }
          const formattedValue = Array.isArray(value) ? value.join(', ') : value
          additionalFieldsItems.push(`<li><strong>${label}</strong> : ${formattedValue}</li>`)
        }
      })
    }
    formattedBody += additionalFieldsItems.length ? `<ul>${additionalFieldsItems.join('')}</ul>` : ''
    formattedBody += messageTextHtml.trim() ? `<p><strong>${t('messageBody')}</strong><br>${messageTextHtml}</p>` : ''
  }

  await $fetch('/simple-directory/api/mails/contact', {
    method: 'POST',
    body: {
      token: tokenFetch.data.value,
      from: message.value.from,
      subject: formattedSubject,
      text: formattedBody,
    },
  })

  formRef.value?.reset() // Reset validation state
}, {
  success: t('messageSent'),
})

const submitContact = async () => {
  const { valid: isValid } = await formRef.value.validate()
  if (isValid) sendMessage.execute()
}

</script>
