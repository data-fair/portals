<template>
  <!--
    link => keeps the ripple, hover styles and pointer cursor while rendering a
    div: the actual link is the overlay below, see card-overlay-link
  -->
  <v-hover v-slot="{ isHovering, props: hoverProps }">
    <v-card
      v-bind="hoverProps"
      :elevation="hoverFx.elevation(isHovering, cardConfig.elevation ?? portalConfig.defaults?.elevation)"
      :color="hoverFx.background(isHovering)"
      :rounded="cardConfig.rounded ?? portalConfig.defaults?.rounded"
      :style="hoverFx.rootStyle(isHovering)"
      class="h-100 d-flex flex-column"
      link
    >
      <!-- no link in preview -->
      <card-overlay-link
        v-if="!preview"
        :to="`/datasets/${dataset.slug}`"
        :label="dataset.title"
      />

      <!--
        flex-nowrap => prevent columns from wrapping on multiple rows
        no-gutters => remove spaces between columns
      -->
      <v-row
        class="flex-nowrap"
        no-gutters
      >
        <!-- Thumbnail (Left Location) -->
        <!-- On mobile, always use top location -->
        <template v-if="thumbnail.show && thumbnail.location === 'left' && !$vuetify.display.smAndDown">
          <v-col
            cols="4"
            class="overflow-hidden"
          >
            <template v-if="currentThumbnailUrl">
              <div
                :style="[leftThumbnailStyle, hoverFx.imageStyle(isHovering)]"
                aria-hidden="true"
              />
              <!-- background-image emits no error event, this hidden probe drives the fallback -->
              <img
                ref="thumbnailProbe"
                :src="currentThumbnailUrl"
                class="d-none"
                alt=""
                aria-hidden="true"
                @error="onThumbnailError"
              >
            </template>
          </v-col>
          <v-divider vertical />
        </template>

        <!-- Main column -->
        <!--
          d-flex flex-column => make the column take full height of the card and arrange content vertically
          min-width: 0 => override default min-width: auto to allow the column to shrink below its content's intrinsic width, enabling text truncation and preventing card overflow
        -->
        <v-col
          class="d-flex flex-column"
          style="min-width: 0"
        >
          <!-- Thumbnail (Top Location) -->
          <div
            v-if="thumbnail.show && (thumbnail.location === 'top' || (thumbnail.location === 'left' && $vuetify.display.smAndDown)) && currentThumbnailUrl"
            aria-hidden="true"
            class="flex-grow-0 overflow-hidden"
          >
            <v-img
              :src="currentThumbnailUrl"
              :cover="thumbnail.crop"
              :style="hoverFx.imageStyle(isHovering)"
              height="170"
              alt=""
              @error="onThumbnailError"
            />
          </div>

          <card-hover-title
            :title="dataset.title"
            :lines-count="cardConfig.titleLinesCount ?? 2"
            :hover-fx="hoverFx"
            :is-hovering="isHovering"
          />

          <!-- Thumbnail (Center Location) -->
          <div
            v-if="thumbnail.show && thumbnail.location === 'center' && currentThumbnailUrl"
            aria-hidden="true"
            class="flex-grow-0 overflow-hidden"
          >
            <v-img
              :src="currentThumbnailUrl"
              :cover="thumbnail.crop"
              :style="hoverFx.imageStyle(isHovering)"
              height="170"
              alt=""
              @error="onThumbnailError"
            />
          </div>

          <v-card-text
            v-if="((cardConfig.showSummary ?? true) || (thumbnail.show && thumbnail.useSummary && thumbnail.location === 'center' && !currentThumbnailUrl)) && dataset.summary?.length"
            class="pb-0"
          >
            {{ dataset.summary }}
          </v-card-text>

          <v-spacer />

          <!-- Topics List -->
          <topics-list
            v-if="cardConfig.topics?.show && dataset.topics?.length"
            :config="cardConfig.topics"
            :topics="dataset.topics"
            class="px-4 mt-2 flex-grow-0"
          />

          <!-- Keywords list -->
          <keywords-list
            v-if="cardConfig.keywords?.show && dataset.keywords?.length"
            :config="cardConfig.keywords"
            :keywords="dataset.keywords"
            class="px-4 mt-2 flex-grow-0"
          />

          <!-- Content types -->
          <div
            v-if="cardConfig.showContentTypes"
            class="d-flex flex-wrap ga-3 px-4 mt-2 text-body-medium"
          >
            <span
              v-for="content in contentTypes"
              :key="content.key"
              class="d-flex align-center ga-1"
            >
              <v-icon
                :icon="content.icon"
                size="small"
              />
              {{ t(`contentTypes.${content.key}`) }}
            </span>
          </div>

          <!-- Metadata quality -->
          <div
            v-if="cardConfig.showMetadataQuality && dataset.completeness"
            class="d-flex align-center ga-2 px-4 mt-2 text-body-medium"
          >
            {{ t('metadataQuality') }}
            <dataset-quality-bar
              :score="dataset.completeness.score"
              class="flex-grow-1"
              style="max-width: 160px"
            />
          </div>

          <!-- Owner / Updated At -->
          <!-- the separator leads the date and sits in the clipped negative margin when the date starts a line -->
          <div
            v-if="showOwner || cardConfig.showUpdatedAt"
            class="px-4 my-2"
          >
            <div class="overflow-hidden">
              <div class="d-flex flex-wrap align-center gr-1 ms-n5">
                <card-owner
                  v-if="showOwner"
                  :owner="dataset.owner"
                  :display="ownerDisplay"
                  class="ms-5"
                />
                <span
                  v-if="cardConfig.showUpdatedAt"
                  class="d-flex text-body-medium"
                >
                  <span
                    class="text-center flex-shrink-0"
                    style="width: 20px"
                    aria-hidden="true"
                  >{{ ownerDisplay === 'avatarName' ? '·' : '' }}</span>
                  {{ t('updatedAt') }} {{ dayjs(dataset.modified || dataset.dataUpdatedAt || dataset.updatedAt).format('L') }}
                </span>
              </div>
            </div>
          </div>
          <div
            v-else
            class="mt-3"
          />

          <!-- Actions (Bottom Location) -->
          <template v-if="(actionsLocation === 'bottom' || (actionsLocation === 'right' && $vuetify.display.smAndDown)) && !dataset.isMetaOnly">
            <v-divider />
            <!--
              ga-0 => remove default v-card-actions gap between action buttons
              position-relative + z-index => sit above the card link overlay, so this
              strip is not part of the card link and only its buttons are clickable
              min-height: auto => remove default v-card-actions min-height
            -->
            <v-card-actions
              class="py-2 ga-0 cursor-default position-relative"
              style="min-height: auto; z-index: 2"
            >
              <action-btn
                :to="`/datasets/${dataset.slug}/table`"
                :action-style="cardConfig.actionsStyle"
                :icon="mdiTableLarge"
                :resource-title="dataset.title"
                :text="t('text.table')"
                :tooltip="t('tooltip.table')"
              />
              <action-btn
                v-if="dataset.bbox?.length"
                :to="`/datasets/${dataset.slug}/map`"
                :action-style="cardConfig.actionsStyle"
                :icon="mdiMapMarker"
                :resource-title="dataset.title"
                :text="t('text.map')"
                :tooltip="t('tooltip.map')"
              />
              <action-btn
                :to="`/datasets/${dataset.slug}/api-doc`"
                :action-style="cardConfig.actionsStyle"
                :icon="mdiCog"
                :resource-title="dataset.title"
                :text="t('text.api')"
                :tooltip="t('tooltip.api')"
              />
            </v-card-actions>
          </template>
        </v-col>

        <!-- Actions (Right Location) -->
        <template v-if="actionsLocation === 'right' && !$vuetify.display.smAndDown && !dataset.isMetaOnly">
          <v-divider vertical />
          <!--
            cols=auto => fit column width to largest button
            position-relative + z-index => same as the bottom actions strip, this column
            sits above the card link overlay and is not part of the card link
          -->
          <v-col
            cols="auto"
            class="pa-2 cursor-default position-relative"
            style="z-index: 2"
          >
            <action-btn
              :to="`/datasets/${dataset.slug}/table`"
              :action-style="cardConfig.actionsStyle"
              :icon="mdiTableLarge"
              :resource-title="dataset.title"
              :text="t('text.table')"
              :tooltip="t('tooltip.table')"
              block
            />
            <action-btn
              v-if="dataset.bbox?.length"
              :to="`/datasets/${dataset.slug}/map`"
              :action-style="cardConfig.actionsStyle"
              :icon="mdiMapMarker"
              :resource-title="dataset.title"
              :text="t('text.map')"
              :tooltip="t('tooltip.map')"
              block
            />
            <action-btn
              :to="`/datasets/${dataset.slug}/api-doc`"
              :action-style="cardConfig.actionsStyle"
              :icon="mdiCog"
              :resource-title="dataset.title"
              :text="t('text.api')"
              :tooltip="t('tooltip.api')"
              block
            />
          </v-col>
        </template>
      </v-row>
    </v-card>
  </v-hover>
</template>

<i18n lang="yaml">
  en:
    updatedAt: Updated at
    metadataQuality: Metadata completeness score
    contentTypes:
      metadata: Metadata
      data: Data
      applications: Visualizations
    text:
      table: Table
      map: Map
      api: API
    tooltip:
      table: Open the table view in full page
      map: Open the map view in full page
      api: Open the API documentation in full page

  fr:
    updatedAt: Mis à jour le
    metadataQuality: Score de complétion des métadonnées
    contentTypes:
      metadata: Métadonnées
      data: Données
      applications: Visualisations
    text:
      table: Tableau
      map: Carte
      api: API
    tooltip:
      table: Ouvrir la vue tableau en pleine page
      map: Ouvrir la vue carte en pleine page
      api: Ouvrir la documentation d'API en pleine page

</i18n>

<script setup lang="ts">
import type { Dataset } from '#api/types/index.ts'
import type { DatasetCard } from '#api/types/portal/index.js'
import { mdiChartBar, mdiCog, mdiInformationOutline, mdiMapMarker, mdiTableLarge } from '@mdi/js'

const { dataset, cardConfig, isPortalConfig } = defineProps<{
  dataset: Omit<Dataset, 'userPermissions'>,
  cardConfig: DatasetCard
  isPortalConfig?: boolean
}>()

const { portalConfig, preview } = usePortalStore()
const { t } = useI18n()
const { dayjs } = useLocaleDayjs()
const getPageImageSrc = usePageImageSrc()
const getPortalImageSrc = usePortalImageSrc()
const hoverFx = useHoverConfig(() => cardConfig.hover)
const thumbnail = computed(() => ({ show: true, location: 'center', crop: true, ...cardConfig.thumbnail }))
const actionsLocation = computed(() => cardConfig.actionsLocation ?? 'bottom')
const ownerDisplay = computed(() => cardConfig.ownerDisplay ?? 'avatar')

const candidates = computed(() => datasetThumbnailCandidates(
  dataset,
  cardConfig,
  portalConfig.value.topics,
  getPortalImageSrc,
  isPortalConfig ? getPortalImageSrc : getPageImageSrc
))

const showOwner = computed(() => ownerDisplay.value !== 'none')

const contentTypes = computed(() => [
  { key: 'metadata', icon: mdiInformationOutline },
  ...(dataset.isMetaOnly ? [] : [{ key: 'data', icon: mdiTableLarge }]),
  ...(dataset.extras?.applications?.length ? [{ key: 'applications', icon: mdiChartBar }] : [])
])

const thumbnailProbe = useTemplateRef('thumbnailProbe')
const { currentThumbnailUrl, onThumbnailError } = useThumbnailFallback(candidates, thumbnailProbe)

// Set thumbnail in background for left location to cover full height of the card
const leftThumbnailStyle = computed(() => {
  if (!currentThumbnailUrl.value) return undefined
  return {
    backgroundImage: `url("${currentThumbnailUrl.value}")`,
    backgroundSize: thumbnail.value.crop ? 'cover' : 'contain',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    minHeight: '200px',
    height: '100%'
  }
})

</script>
