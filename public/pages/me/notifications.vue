<template lang="html">
  <v-container style="max-width:640px !important;">
    <h2 class="text-h4 my-4 ml-3">
      <v-icon
        size="36"
        color="primary"
        style="top: -2px"
      >
        mdi-bell-circle
      </v-icon> Mes notifications
    </h2>
    <p class="mt-6">
      Vous pouvez configurer ici des notifications globales sur ce portail de données.
    </p>
    <v-alert
      type="info"
      outlined
    >
      Pour des notifications ciblées sur des jeux de données visitez leurs pages individuelles et cliquez sur la cloche.
    </v-alert>
    <d-frame-wrapper
      v-if="notifUrl"
      iframe-title="Mes notifications"
      :src="notifUrl"
    />
    <!-- TODO: configure this page to perfectly suit our needs
      <d-frame-wrapper
      :src="`${notifyUrl}/embed/subscriptions`"
    />-->
  </v-container>
</template>

<script>
const { mapState, mapGetters } = require('vuex')

export default {
  components: {
    DFrameWrapper: process.client ? () => import('~/components-no-autoload/d-frame-wrapper.vue') : { render: () => null }
  },
  layout: 'personal',
  middleware: ['portal-required', 'auth-required'],
  data () {
    return { topics: null }
  },
  computed: {
    ...mapState(['config', 'publicBaseUrl', 'portal']),
    ...mapGetters(['owner', 'directoryUrl', 'notifyUrl', 'dataFairUrl']),
    ...mapGetters('session', ['user', 'activeAccount']),
    notifUrl () {
      if (!this.topics) return
      const portalTitle = this.config.title || new URL(window.location.href).host
      const keys = [`data-fair:dataset-published:data-fair-portals:${this.portal._id}`]
      const titles = ['Nouveau jeu de données sur ' + portalTitle]
      for (const topic of this.topics) {
        keys.push(`data-fair:dataset-published-topic:data-fair-portals:${this.portal._id}:${topic.id}`)
        titles.push(`Nouveau jeu de données dans la thématique ${topic.title} sur ${portalTitle}`)
      }
      const icon = `${this.directoryUrl}/api/avatars/${this.config.owner.type}/${this.config.owner.id}/avatar.png`
      const urlTemplate = `${this.publicBaseUrl}/datasets/{id}`
      let sender = `${this.config.owner.type}:${this.config.owner.id}`
      if (this.config.owner.department) sender += ':' + this.config.owner.department
      return `${this.notifyUrl}/embed/subscribe?key=${encodeURIComponent(keys.join(','))}&title=${encodeURIComponent(titles.join(','))}&icon=${encodeURIComponent(icon)}&url-template=${encodeURIComponent(urlTemplate)}&register=false&sender=${encodeURIComponent(sender)}&outputs=auto`
    }
  },
  async mounted () {
    const params = {
      facets: 'topics',
      owner: this.owner,
      publicationSites: 'data-fair-portals:' + this.portal._id,
      size: 0
    }
    if (this.config.authentication === 'none') params.visibility = 'public'
    const datasets = await this.$axios.$get(this.$store.getters.dataFairUrl + '/api/v1/datasets', { params })
    this.topics = datasets.facets.topics.map(t => t.value)
  }
}
</script>
