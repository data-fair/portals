<template>
  <!-- Validate draft -->
  <v-list-item
    :disabled="!isSavingDraft && !hasDraftDiff"
    :loading="validateDraft.loading.value"
    :aria-disabled="String(!isSavingDraft && !hasDraftDiff)"
    role="button"
    @click="validateDraft.execute()"
  >
    <template #prepend>
      <v-icon
        :icon="mdiFileReplace"
        color="success"
      />
    </template>
    {{ t('validateDraft') }}
  </v-list-item>

  <!-- Cancel draft -->
  <v-menu
    v-model="showCancelDraftMenu"
    :close-on-content-click="false"
    max-width="500"
  >
    <template #activator="{ props }">
      <v-list-item
        v-bind="props"
        :disabled="isSavingDraft || !hasDraftDiff"
        :loading="cancelDraft.loading.value"
        :aria-disabled="String(isSavingDraft || !hasDraftDiff)"
        role="button"
      >
        <template #prepend>
          <v-icon
            :icon="mdiFileCancel"
            color="warning"
          />
        </template>
        {{ t('cancelDraft') }}
      </v-list-item>
    </template>
    <template #default="{ isActive }">
      <v-card
        :title="t('cancelingDraft')"
        :text="t('confirmCancelDraft')"
        :loading="cancelDraft.loading.value ? 'warning' : undefined"
        variant="elevated"
      >
        <v-card-actions>
          <v-spacer />
          <v-btn
            :disabled="cancelDraft.loading.value"
            @click="isActive.value = false"
          >
            {{ t('no') }}
          </v-btn>
          <v-btn
            :loading="cancelDraft.loading.value"
            color="warning"
            variant="flat"
            @click="cancelDraft.execute()"
          >
            {{ t('yes') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </template>
  </v-menu>

  <v-divider class="my-2" />

  <!-- Events -->
  <custom-router-link :to="`/portals/${portal._id}/events`">
    <v-list-item link>
      <template #prepend>
        <v-icon
          :icon="mdiClipboardTextClock"
          color="primary"
        />
      </template>
      {{ t('events') }}
    </v-list-item>
  </custom-router-link>

  <!-- Manage contributions -->
  <v-list-item
    v-if="canEditContributions"
    @click="showContributionsDialog = true"
  >
    <template #prepend>
      <v-icon
        :icon="mdiAccountGroup"
        color="primary"
      />
    </template>
    {{ t('manageContributions') }}
  </v-list-item>
  <portal-contributions-dialog
    v-if="canEditContributions"
    v-model="showContributionsDialog"
    :portal="portal"
    @refresh-portal="emit('refresh-portal')"
  />

  <!-- Change owner -->
  <v-menu
    v-if="hasDepartments && (session.state.accountRole === 'admin' || session.state.user.adminMode)"
    v-model="showChangeOwnerMenu"
    :close-on-content-click="false"
    max-width="500"
  >
    <template #activator="{ props }">
      <v-list-item
        v-bind="props"
        rounded
      >
        <template #prepend>
          <v-icon
            :icon="mdiAccount"
            color="warning"
          />
        </template>
        {{ t('changeOwner') }}
      </v-list-item>
    </template>
    <v-card
      rounded="lg"
      variant="elevated"
    >
      <v-card-title primary-title>
        {{ t('changeOwner') }}
      </v-card-title>
      <v-progress-linear
        v-if="changeOwner.loading.value"
        color="warning"
        indeterminate
      />
      <v-card-text>
        <owner-pick
          v-model="newOwner"
          v-model:ready="ownersReady"
          hide-message
        />
        <v-alert
          :title="t('sensitiveOperation')"
          :text="t('changeOwnerWarning')"
          type="warning"
          variant="outlined"
        />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn
          :disabled="changeOwner.loading.value"
          @click="showChangeOwnerMenu = false"
        >
          {{ t('cancel') }}
        </v-btn>
        <v-btn
          :disabled="!ownersReady"
          :loading="changeOwner.loading.value"
          color="warning"
          variant="flat"
          @click="changeOwner.execute()"
        >
          {{ t('confirm') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-menu>

  <!-- Delete portal -->
  <v-menu
    v-model="showDeleteMenu"
    :close-on-content-click="false"
    max-width="500"
  >
    <template #activator="{ props }">
      <v-list-item v-bind="props">
        <template #prepend>
          <v-icon
            :icon="mdiDelete"
            color="warning"
          />
        </template>
        {{ t('deletePortal') }}
      </v-list-item>
    </template>
    <v-card
      :title="t('deletingPortal')"
      :loading="deletePortal.loading.value ? 'warning' : undefined"
      rounded="lg"
      variant="elevated"
    >
      <v-card-text class="pb-0">
        {{ t('confirmDeletePortal', { title: portal.title }) }}
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn
          :disabled="deletePortal.loading.value"
          @click="showDeleteMenu = false"
        >
          {{ t('no') }}
        </v-btn>
        <v-btn
          :loading="deletePortal.loading.value"
          color="warning"
          variant="flat"
          @click="deletePortal.execute()"
        >
          {{ t('yes') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-menu>

  <v-divider
    v-if="session.state.user?.adminMode"
    class="my-2"
  />

  <!-- Manage domain exposure -->
  <custom-router-link
    v-if="session.state.user?.adminMode"
    :to="`/portals/${portal._id}/ingress`"
  >
    <v-list-item link>
      <template #prepend>
        <v-icon
          :icon="mdiShieldLinkVariant"
          color="admin"
        />
      </template>
      {{ t('manageDomainExposure') }}
    </v-list-item>
  </custom-router-link>

  <!-- Manage whiteLabel -->
  <v-menu
    v-if="session.state.user?.adminMode"
    v-model="showWhiteLabelMenu"
    :close-on-content-click="false"
    max-width="500"
  >
    <template #activator="{ props }">
      <v-list-item v-bind="props">
        <template #prepend>
          <v-icon
            :icon="mdiShieldStar"
            color="admin"
          />
        </template>
        {{ t('administration') }}
      </v-list-item>
    </template>
    <v-card
      :title="t('administrationConfiguration')"
      :loading="updateAdminConfig.loading.value ? 'admin' : undefined"
      color="admin"
      rounded="lg"
      variant="text"
    >
      <v-card-text>
        <v-checkbox
          :model-value="portal.whiteLabel"
          :label="t('enableWhiteLabel')"
          :disabled="updateAdminConfig.loading.value"
          color="admin"
          density="comfortable"
          hide-details
          @update:model-value="(value) => updateAdminConfig.execute('whiteLabel', !!value)"
        />
        <v-checkbox
          :model-value="portal.isReference"
          :label="t('defineIsReference')"
          :disabled="updateAdminConfig.loading.value"
          color="admin"
          density="comfortable"
          hide-details
          @update:model-value="(value) => updateAdminConfig.execute('isReference', !!value)"
        />
        <v-checkbox
          :model-value="portal.md2Compat"
          :label="t('enableMd2Compat')"
          :disabled="updateAdminConfig.loading.value"
          color="admin"
          density="comfortable"
          hide-details
          @update:model-value="(value) => updateAdminConfig.execute('md2Compat', !!value)"
        />
      </v-card-text>
    </v-card>
  </v-menu>

  <v-divider class="my-2" />

  <!-- View draft link -->
  <v-list-item
    :href="$uiConfig.portalUrlPattern.replace('{subdomain}', portal._id + '.draft')"
    target="_blank"
    rel="noopener"
  >
    <template #prepend>
      <v-icon
        :icon="mdiFileExport"
        color="primary"
      />
    </template>
    {{ t('viewDraft') }}
  </v-list-item>

  <!-- View portal link -->
  <v-list-item
    :href="portal.ingress?.url || $uiConfig.portalUrlPattern.replace('{subdomain}', portal._id)"
    target="_blank"
    rel="noopener"
  >
    <template #prepend>
      <v-icon
        :icon="mdiOpenInNew"
        color="primary"
      />
    </template>
    {{ t('viewPortal') }}
  </v-list-item>

  <!-- View portal pages list -->
  <custom-router-link :to="`/pages?portal=${portal._id}`">
    <v-list-item link>
      <template #prepend>
        <v-icon
          :icon="mdiViewDashboardEdit"
          color="primary"
        />
      </template>
      {{ t('viewPortalPages') }}
    </v-list-item>
  </custom-router-link>
</template>

<i18n lang="yaml">
  en:
    administration: Administration
    administrationConfiguration: Super admin configuration
    cancel: Cancel
    cancelDraft: Cancel draft
    cancelingDraft: Canceling draft
    confirmCancelDraft: Are you sure you want to cancel the draft? All changes will be lost and cannot be recovered.
    changeOwner: Change owner
    changeOwnerWarning: Changing the owner of a portal may have consequences on permissions.
    confirm: Confirm
    confirmDeletePortal: Do you really want to delete the portal "{title}"? Deletion is permanent and data cannot be recovered.
    defineIsReference: Define as reference template
    deletePortal: Delete portal
    deletingPortal: Deleting portal
    enableMd2Compat: MD2 compatibility
    enableWhiteLabel: Enable white label
    errorChangingOwner: Error while changing the owner
    errorDeletingPortal: Error while deleting the portal
    errorUpdatingAdminConfig: Error while updating admin configuration
    events: Events
    manageContributions: Contribution management
    manageDomainExposure: Manage domain exposure
    no: No
    ownerChanged: Owner changed!
    portalDeleted: Portal deleted!
    sensitiveOperation: Sensitive operation
    validateDraft: Validate draft
    draftValidated: The draft was validated.
    draftCanceled: The draft was canceled.
    viewDraft: View draft
    viewPortal: View portal
    viewPortalPages: View published pages on this portal
    adminConfigUpdated: Admin configuration updated!
    yes: Yes

  fr:
    administration: Administration
    administrationConfiguration: Configuration super administrateur
    cancel: Annuler
    cancelDraft: Annuler le brouillon
    cancelingDraft: Annulation du brouillon
    confirmCancelDraft: Êtes-vous sûr de vouloir annuler le brouillon ? Tous les changements seront perdus et ne pourront pas être récupérés.
    changeOwner: Changer le propriétaire
    changeOwnerWarning: Changer le propriétaire d'un portail peut avoir des conséquences sur les permissions.
    confirm: Confirmer
    confirmDeletePortal: Voulez-vous vraiment supprimer le portail "{title}" ? La suppression est définitive et les données ne pourront pas être récupérées.
    defineIsReference: Définir comme modèle de référence
    deletePortal: Supprimer le portail
    deletingPortal: Suppression du portail
    enableMd2Compat: Compatibilité MD2
    enableWhiteLabel: Activer la marque blanche
    errorChangingOwner: Erreur lors du changement de propriétaire
    errorDeletingPortal: Erreur lors de la suppression du portail
    errorUpdatingAdminConfig: Erreur lors de la mise à jour de la configuration administrateur
    events: Traçabilité
    manageContributions: Gestion des contributions
    manageDomainExposure: Exposition du domaine
    no: Non
    ownerChanged: Propriétaire changé !
    portalDeleted: Portail supprimé !
    sensitiveOperation: Opération sensible
    validateDraft: Valider le brouillon
    draftValidated: Le brouillon a été validé.
    draftCanceled: Le brouillon a été annulé.
    viewDraft: Voir le brouillon
    viewPortal: Visiter le portail
    viewPortalPages: Voir les pages publiées sur ce portail
    adminConfigUpdated: Configuration administrateur mise à jour !
    yes: Oui

</i18n>

<script setup lang="ts">
import type { Portal } from '#api/types/portal/index.ts'

import { mdiDelete, mdiFileReplace, mdiFileExport, mdiFileCancel, mdiOpenInNew, mdiShieldLinkVariant, mdiAccount, mdiAccountGroup, mdiClipboardTextClock, mdiShieldStar, mdiViewDashboardEdit } from '@mdi/js'
import ownerPick from '@data-fair/lib-vuetify/owner-pick.vue'
import { emitAgentEvent } from '@data-fair/lib-vue-agents'

const { t } = useI18n()
const router = useRouter()
const session = useSessionAuthenticated()
const hasDepartments = useHasDepartments()
const showChangeOwnerMenu = ref(false)
const showDeleteMenu = ref(false)
const showWhiteLabelMenu = ref(false)
const showContributionsDialog = ref(false)

const canEditContributions = computed(() => session.state.accountRole === 'admin' || session.state.user.adminMode)

const ownersReady = ref(false)
const newOwner = ref<Record<string, string> | null>(null)

const emit = defineEmits<{ (e: 'refresh-portal'): void }>()
const { portal, isSavingDraft, hasDraftDiff } = defineProps<{
  hasDraftDiff: boolean
  isSavingDraft: boolean
  portal: Portal
}>()
const showCancelDraftMenu = ref(false)

// role and aria-disabled: a clickable v-list-item inside a v-list is rendered as a
// plain listitem, so the action was not announced as a button and its disabled state
// was invisible — people pressed it, saw nothing and believed the draft unsaved.
// A click right after an edit lands while that edit is being saved: a judged run's click did
// nothing then (the button was disabled for that instant) and the portal kept its old menu.
// The validation waits for the save, then publishes what it saved.
const validateDraft = useAsyncAction(async () => {
  if (isSavingDraft) {
    await new Promise<void>(resolve => {
      const stop = watch(() => isSavingDraft, (saving) => { if (!saving) { stop(); resolve() } })
    })
    await nextTick()
  }
  if (!hasDraftDiff) return
  await $fetch(`portals/${portal._id}/draft`, { method: 'POST' })
  emit('refresh-portal')
  // lets an assistant waiting on the person's click (wait_for_user_action) resume
  emitAgentEvent('draft-validated', { portal: portal.config?.title })
}, { success: t('draftValidated') })

const cancelDraft = useAsyncAction(async () => {
  await $fetch(`portals/${portal._id}/draft`, { method: 'DELETE' })
  emit('refresh-portal')
  showCancelDraftMenu.value = false
}, { success: t('draftCanceled') })

const changeOwner = useAsyncAction(
  async () => {
    await $fetch(`/portals/${portal._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ owner: newOwner.value })
    })
    showChangeOwnerMenu.value = false
  },
  {
    success: t('ownerChanged'),
    error: t('errorChangingOwner'),
  }
)

const deletePortal = useAsyncAction(async () => {
  await $fetch(`portals/${portal._id}`, { method: 'DELETE' })
  router.replace('/portals')
}, {
  success: t('portalDeleted'),
  error: t('errorDeletingPortal'),
})

const updateAdminConfig = useAsyncAction(async (key: string, value: boolean) => {
  await $fetch(`/portals/${portal._id}`, {
    method: 'PATCH',
    body: JSON.stringify({ [key]: value })
  })
  emit('refresh-portal')
}, {
  success: t('adminConfigUpdated'),
  error: t('errorUpdatingAdminConfig'),
})

</script>

<style scoped>
</style>
