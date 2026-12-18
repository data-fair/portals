<template>
  <div class="layout-skip-links">
    <nav
      :aria-label="t('quickAccess')"
      class="bg-surface pa-2"
    >
      <ul
        class="d-flex ga-4 justify-center pa-0 ma-0"
        style="list-style: none"
      >
        <li
          v-for="target in targets"
          :key="target.id"
        >
          <a
            :href="`#${target.id}`"
            class="text-primary"
            @click.prevent="skipTo(target.id)"
          >
            {{ t(target.labelKey) }}
          </a>
        </li>
      </ul>
    </nav>
  </div>
</template>

<i18n lang="yaml">
  en:
    quickAccess: 'Quick access'
    content: 'Skip to content'
    navigation: 'Skip to menu'
    footer: 'Skip to footer'
    sidebarNavigation: 'Skip to sidebar navigation'
  fr:
    quickAccess: 'Accès rapide'
    content: 'Aller au contenu'
    navigation: 'Aller au menu'
    footer: 'Aller au pied de page'
    sidebarNavigation: 'Aller à la navigation latérale'
</i18n>

<script setup lang="ts">

interface SkipLinkTarget {
  id: string
  labelKey: string
}

defineProps<{ targets: SkipLinkTarget[] }>()

const { t } = useI18n()

const skipTo = (id: string) => {
  const el = document.getElementById(id)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth' })
  el.focus()
}

</script>

<style scoped>
.layout-skip-links {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 9999;
  transform: translateY(-100%);
  transition: transform 0.2s ease-in-out;
}

.layout-skip-links:focus-within {
  transform: translateY(0);
}
</style>
