<template>
  <nav
    ref="navRootRef"
    :aria-label="t('mainNavigation')"
    class="nav-tabs-wrapper"
  >
    <v-tabs
      v-model="modelTab"
      :slider-color="navBarConfig.sliderColor"
      :class="{ 'ml-8': navBarConfig.align === 'left', 'nav-tabs': true }"
      show-arrows
    >
      <div
        v-for="{ link, i } of tabs"
        :key="i"
        role="listitem"
        class="d-flex"
      >
        <v-menu
          v-if="link.type === 'submenu' && hasVisibleEntries(link)"
          content-class="rounded-t-0"
          @update:model-value="(open) => onMenuToggle(i, open)"
        >
          <template #activator="{ props: menuProps }">
            <v-tab
              v-bind="menuProps"
              :aria-haspopup="undefined"
              :aria-owns="undefined"
              :class="[
                navBarConfig.tabsStyle?.includes('uppercaseTitle') ? 'text-uppercase' : undefined,
                navBarConfig.tabsStyle?.includes('boldTitle') ? 'font-weight-bold' : undefined
              ]"
              :style="navBarConfig.tabsStyle?.includes('largerFont') ? 'font-size: 1rem' : undefined"
              :text="link.title"
              :append-icon="mdiChevronDown"
              :value="i"
              :aria-controls="`nav-submenu-${i}`"
            >
              <template
                v-if="link.icon && (link.icon.mdi?.svgPath || link.icon.custom)"
                #prepend
              >
                <v-icon
                  :icon="link.icon.mdi?.svgPath || link.icon.custom"
                  :color="link.icon.color"
                />
              </template>
            </v-tab>
          </template>
          <nav-tabs-menu-item
            :children="link.children"
            :header-page="link.headerPage"
            :list-id="`nav-submenu-${i}`"
            :list-label="link.title"
            @keydown="(e: KeyboardEvent) => onMenuKeydown(i, e)"
          />
        </v-menu>
        <v-tab
          v-else
          :class="[
            navBarConfig.tabsStyle?.includes('uppercaseTitle') ? 'text-uppercase' : undefined,
            navBarConfig.tabsStyle?.includes('boldTitle') ? 'font-weight-bold' : undefined
          ]"
          :style="navBarConfig.tabsStyle?.includes('largerFont') ? 'font-size: 1rem' : undefined"
          :text="resolveLinkTitle(link, locale)"
          :to="!isExternalLink(link) ? resolveLink(link) : undefined"
          :href="isExternalLink(link) ? resolveLink(link) : undefined"
          :target="link.type === 'external' && (link.target ?? true) ? '_blank' : undefined"
          :rel="linkRel(resolveLink(link), link.type === 'external' && (link.target ?? true))"
          :title="link.type === 'external' && (link.target ?? true) ? resolveLinkTitle(link, locale) + ' - ' + t('newWindow') : undefined"
          :value="i"
        >
          <template
            v-if="link.icon && (link.icon.mdi?.svgPath || link.icon.custom)"
            #prepend
          >
            <v-icon
              :icon="link.icon.mdi?.svgPath || link.icon.custom"
              :color="link.icon.color"
            />
          </template>
        </v-tab>
      </div>
    </v-tabs>
  </nav>
</template>

<i18n lang="yaml">
  en:
    mainNavigation: 'Main navigation'
    newWindow: 'New window'
  fr:
    mainNavigation: 'Navigation principale'
    newWindow: 'Nouvelle fenêtre'
</i18n>

<script setup lang="ts">
import type { MenuItem, NavBar } from '#api/types/portal'
import { mdiChevronDown } from '@mdi/js'
import { findActiveMenuIndex, hasVisibleEntries } from '../../utils/nav-active'

const { navigation } = defineProps<{
  navigation: MenuItem[]
  navBarConfig: NavBar
}>()

const route = useRoute()
const { locale, t } = useI18n()
const { isExternalLink, resolveLink, resolveLinkTitle, activePageGroupRootPath, activePageGroupId, linkRel } = useNavigationStore()
const { preview } = usePortalStore()

// a tab keeps the index of its menu entry, the one findActiveMenuIndex gives
const tabs = computed(() => navigation.map((link, i) => ({ link, i })).filter(({ link }) => !link.hidden))

const navRootRef = ref<HTMLElement>()

// we use MutationObserver to watch for change of class .v-slide-group--is-overflowing by vuetify
// https://github.com/vuetifyjs/vuetify/blob/master/packages/vuetify/src/components/VSlideGroup/VSlideGroup.tsx#L153
const overflowing = defineModel('overflowing', { type: Boolean })
let overflowObserver: MutationObserver
let ariaObserver: MutationObserver

/**
 * Strip the ARIA tablist pattern that Vuetify applies to <v-tabs>/<v-tab>.
 * The header navigation is a list of page links, not tabs controlling panels:
 * the tablist pattern forces arrow-key roving focus which is confusing here.
 * With these overrides each tab becomes a regular focusable link/button and Tab
 * key moves through them naturally. Scoped to this component only.
 */
function sanitizeTabsAria () {
  const root = navRootRef.value
  if (!root) return
  const tablist = root.querySelector('[role="tablist"]')
  if (tablist) tablist.removeAttribute('role')
  // a list of page links (RGAA 9.3), each wrapped in a role="listitem"
  const content = root.querySelector('.v-slide-group__content')
  if (content && content.getAttribute('role') !== 'list') content.setAttribute('role', 'list')
  root.querySelectorAll('.v-tab').forEach((tab) => {
    if (tab.getAttribute('role') === 'tab') tab.removeAttribute('role')
    if (tab.hasAttribute('aria-selected')) tab.removeAttribute('aria-selected')
    if (tab.getAttribute('tabindex') !== '0') tab.setAttribute('tabindex', '0')
  })
}

/**
 * On submenu open: focus the first item so Tab can flow through the menu
 * like a disclosure (per user request). On close, VMenu already restores focus:
 * to the activator on Escape, to the next element when tabbing out.
 */
function onMenuToggle (tabIndex: number, open: boolean) {
  if (!open) return
  // The menu content is teleported and rendered after the transition. Poll until
  // the focus actually lands: finding the item is not enough, focus() silently
  // no-ops while the overlay is still hidden.
  let attempts = 0
  const tryFocus = () => {
    const first = document.querySelector<HTMLElement>(`#nav-submenu-${tabIndex} .v-list-item`)
    first?.focus()
    if (document.activeElement !== first && attempts++ < 10) setTimeout(tryFocus, 20)
  }
  tryFocus()
}

/**
 * Tab past the last item: VMenu closes and VOverlay gives the focus back to the
 * trigger, then the browser's default Tab moves on from it in Chromium but stays
 * on it in Firefox. Move to the tab stop after the trigger ourselves.
 */
function onMenuKeydown (tabIndex: number, e: KeyboardEvent) {
  if (e.key !== 'Tab' || e.shiftKey) return
  const items = document.querySelectorAll<HTMLElement>(`#nav-submenu-${tabIndex} .v-list-item`)
  if (e.target !== items[items.length - 1]) return
  e.preventDefault()
  const trigger = navRootRef.value?.querySelector(`[aria-controls="nav-submenu-${tabIndex}"]`)
  const tabStops = [...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]')]
    .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('.v-overlay-container') && el.checkVisibility())
  const next = trigger && tabStops[tabStops.indexOf(trigger as HTMLElement) + 1]
  // after VOverlay's focus return, which runs in a post-flush watcher
  setTimeout(() => next?.focus())
}

onMounted(() => {
  const navTabs = document.querySelector('.nav-tabs')!
  overflowObserver = new MutationObserver(() => {
    overflowing.value = !!document.querySelector('.nav-tabs.v-slide-group--is-overflowing')
  })
  overflowObserver.observe(navTabs, { attributes: true, attributeFilter: ['class'] })

  sanitizeTabsAria()
  ariaObserver = new MutationObserver(() => sanitizeTabsAria())
  ariaObserver.observe(navRootRef.value!, {
    attributes: true,
    subtree: true,
    childList: true,
    attributeFilter: ['role', 'tabindex', 'aria-selected']
  })
})
onUnmounted(() => {
  overflowObserver?.disconnect()
  ariaObserver?.disconnect()
})

/** Get the active tab index based on the current route (and the current page's group) */
const computedActiveTab = computed(() => findActiveMenuIndex(navigation, route.path, activePageGroupRootPath.value, activePageGroupId.value))

/** Writable model for v-model */
const modelTab = ref<number | undefined>(computedActiveTab.value)
watch(computedActiveTab, (val) => { if (!preview) modelTab.value = val })
</script>

<style scoped lang="css">
/* Increase the height of the tab slider */
:deep(.v-tab__slider) {
  height: 4px !important;
}
/* Keep the <nav> semantic wrapper neutral in the layout (no box): only the ARIA role/label is added. */
.nav-tabs-wrapper {
  display: contents;
}
/* Vuetify keys the "menu open" tint on [aria-haspopup=menu][aria-expanded=true].
   The submenu triggers drop aria-haspopup (their popup is a list of links, not a
   menu), so re-apply the same overlay opacities on aria-expanded alone. */
:deep(.v-tab[aria-expanded='true'] > .v-btn__overlay) {
  opacity: calc(var(--v-activated-opacity) * var(--v-theme-overlay-multiplier));
}
:deep(.v-tab[aria-expanded='true']:hover > .v-btn__overlay) {
  opacity: calc((var(--v-activated-opacity) + var(--v-hover-opacity)) * var(--v-theme-overlay-multiplier));
}
:deep(.v-tab[aria-expanded='true']:focus-visible > .v-btn__overlay) {
  opacity: calc((var(--v-activated-opacity) + var(--v-focus-opacity)) * var(--v-theme-overlay-multiplier));
}
</style>
