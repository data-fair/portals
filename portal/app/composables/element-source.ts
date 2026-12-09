import type { Application, Dataset } from '#api/types/index.ts'

type SourcedElement = {
  source?: 'manual' | 'dataset' | 'application'
  dataset?: { id: string, slug?: string, title?: string }
  application?: { id: string, slug?: string, title?: string }
}

// The title, summary and description of the dataset or application a title or text element takes its content from
export const useElementSource = (getElement: () => SourcedElement) => {
  const { preview } = usePortalStore()
  const target = computed(() => {
    const element = getElement()
    if (element.source === 'dataset' && element.dataset?.id) return { type: 'datasets', ...element.dataset }
    if (element.source === 'application' && element.application?.id) return { type: 'applications', ...element.application }
    return undefined
  })
  const fetcher = preview ? useFetch<Dataset | Application> : useLocalFetch<Dataset | Application>
  const resourceFetch = fetcher(() => target.value ? `/data-fair/api/v1/${target.value.type}/${target.value.id}` : '', {
    query: { html: 'vuetify' },
    // data-fair ignores select on a single resource: keep the payload sent to the browser small
    pick: ['slug', 'title', 'summary', 'description'],
    enabled: () => !!target.value
  })
  const resource = computed(() => target.value ? resourceFetch.data.value : undefined)
  const unavailable = computed(() => !!target.value && isContentUnavailable(resourceFetch.error?.value))
  const restricted = computed(() => !!target.value && isContentRestricted(resourceFetch.error?.value))
  const resourcePath = computed(() => target.value && `/${target.value.type}/${resource.value?.slug ?? target.value.slug ?? target.value.id}`)
  return { sourced: computed(() => !!target.value), resource, unavailable, restricted, resourcePath }
}
