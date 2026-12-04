<template>
  <v-container
    class="pa-0"
    data-iframe-height
    fluid
  >
    <v-stepper
      v-model="step"
      style="background-color: transparent"
      flat
    >
      <v-stepper-header>
        <template v-if="hasDepartments">
          <v-stepper-item
            :title="t('selectOwner')"
            :color="step === 'owner' ? 'primary' : ''"
            :icon="mdiAccount"
            value="owner"
            editable
          />
          <v-divider />
        </template>
        <v-stepper-item
          :title="t('reuseInformation')"
          :color="step === 'information' ? 'primary' : ''"
          :editable="!hasDepartments || ownersReady"
          :icon="mdiTextBox"
          value="information"
        />
      </v-stepper-header>

      <v-stepper-window>
        <!-- Step 1: Select owner (optional) -->
        <v-stepper-window-item value="owner">
          <owner-pick
            v-model="newOwner"
            v-model:ready="ownersReady"
          />
        </v-stepper-window-item>

        <!-- Step 2: Reuse information -->
        <v-stepper-window-item value="information">
          <v-form
            v-model="valid"
            @submit.prevent
          >
            <v-text-field
              v-model="newReuseTitle"
              :label="t('reuseTitle')"
              :rules="[v => !!v || t('reuseTitleRequired')]"
              hide-details="auto"
              autofocus
              required
            />
          </v-form>
        </v-stepper-window-item>
      </v-stepper-window>

      <v-stepper-actions
        v-if="step !== 'owner' || hasDepartments"
        :prev-text="t('previous')"
        @click:prev="goToPreviousStep()"
      >
        <template #next>
          <v-btn
            :disabled="isNextButtonDisabled"
            :loading="createReuse.loading.value"
            color="primary"
            variant="flat"
            @click="goToNextStep()"
          >
            {{ step === 'information' ? t('create') : t('next') }}
          </v-btn>
        </template>
      </v-stepper-actions>
    </v-stepper>
  </v-container>
</template>

<i18n lang="yaml">
  en:
    reuses: Reuses
    create: Create
    createReuse: Create a reuse
    errorCreatingReuse: Error while creating the reuse
    reuseInformation: Reuse information
    next: Next
    reuseTitle: Reuse title
    reuseTitleRequired: Reuse title is required
    previous: Previous
    selectOwner: Select owner

  fr:
    reuses: Réutilisations
    create: Créer
    createReuse: Créer une réutilisation
    errorCreatingReuse: Erreur lors de la création de la réutilisation
    reuseInformation: Informations de la réutilisation
    next: Suivant
    reuseTitle: Titre de la réutilisation
    reuseTitleRequired: Le titre de la réutilisation est requis
    previous: Précédent
    selectOwner: Sélection du propriétaire

</i18n>

<script setup lang="ts">
import type { Reuse } from '#api/types/reuse/index.ts'
import type { Account } from '@data-fair/lib-common-types/session/index.js'
import { mdiAccount, mdiTextBox } from '@mdi/js'
import OwnerPick from '@data-fair/lib-vuetify/owner-pick.vue'

const hasDepartments = useHasDepartments()
const session = useSessionAuthenticated()
const router = useRouter()
const { t } = useI18n()

const step = ref<'owner' | 'information'>('owner')
const newReuseTitle = ref<string>('')
const newOwner = ref<Account | undefined>(session.state.account)
const ownersReady = ref(false)
const valid = ref(false)

// If no departments, skip to information step
watch(hasDepartments, (value) => {
  if (!value) step.value = 'information'
}, { immediate: true })

const isNextButtonDisabled = computed(() => {
  if (step.value === 'owner') return !ownersReady.value
  if (step.value === 'information') return !valid.value || !newReuseTitle.value
  return false
})

const goToPreviousStep = () => {
  if (step.value === 'information' && hasDepartments.value) {
    step.value = 'owner'
  }
}

const goToNextStep = () => {
  if (step.value === 'owner') {
    step.value = 'information'
  } else if (step.value === 'information') {
    createReuse.execute()
  }
}

const createReuse = useAsyncAction(
  async () => {
    if (!newReuseTitle.value) return

    const reuse = await $fetch<Reuse>($apiPath + '/reuses', {
      method: 'POST',
      body: {
        owner: newOwner.value,
        config: { title: newReuseTitle.value }
      }
    })

    await router.replace({ path: `/reuses/${reuse._id}/edit-config` })
  },
  {
    error: t('errorCreatingReuse')
  }
)

setBreadcrumbs([
  { text: t('reuses'), to: '/reuses' },
  { text: t('createReuse') }
])

</script>
