import type { Portal } from '#api/types/portal'

export const usePortalsById = (showAll?: Ref<boolean>) => {
  const portalsFetch = useFetch<{ results: Pick<Portal, '_id' | 'title' | 'ingress'>[] }>($apiPath + '/portals', {
    query: computed(() => ({ select: '_id,title,ingress', size: 10000, showAll: showAll?.value || undefined }))
  })
  return computed(() => {
    const map: Record<string, { title: string, url: string }> = {}
    for (const portal of portalsFetch.data.value?.results ?? []) {
      map[portal._id] = { title: portal.title, url: portal.ingress?.url || $uiConfig.portalUrlPattern.replace('{subdomain}', portal._id) }
    }
    return map
  })
}
