import { queryOptions } from '@tanstack/react-query'

import { getPublicMaterialHubFn, getPublicMaterialsFn } from './materials.functions'

export const materialsQueryKeys = {
  all: ['materials'] as const,
  list: () => [...materialsQueryKeys.all, 'list'] as const,
  hub: (slug: string) => [...materialsQueryKeys.all, 'hub', slug] as const
}

/** Builds shared SSR + client React Query options for the materials directory. */
export function materialsListQueryOptions() {
  return queryOptions({
    queryKey: materialsQueryKeys.list(),
    queryFn: ({ signal }) => getPublicMaterialsFn({ signal })
  })
}

/** Builds shared SSR + client React Query options for a material hub page. */
export function materialHubQueryOptions(slug: string) {
  const normalizedSlug = slug.trim()
  return queryOptions({
    queryKey: materialsQueryKeys.hub(normalizedSlug),
    queryFn: ({ signal }) => getPublicMaterialHubFn({ data: { slug: normalizedSlug }, signal })
  })
}
