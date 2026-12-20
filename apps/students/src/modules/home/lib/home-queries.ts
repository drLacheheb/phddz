import { queryOptions } from '@tanstack/react-query'

import { getPublicDiscoveryFn, getPublicSearchFn } from './home.functions'

export const homeQueryKeys = {
  all: ['home'] as const,
  discovery: () => [...homeQueryKeys.all, 'discovery'] as const,
  search: (query: string) => [...homeQueryKeys.all, 'search', query] as const
}

export function homeDiscoveryQueryOptions() {
  return queryOptions({
    queryKey: homeQueryKeys.discovery(),
    queryFn: ({ signal }) => getPublicDiscoveryFn({ signal })
  })
}

export function homeSearchQueryOptions(query: string) {
  const normalizedQuery = query.trim()
  return queryOptions({
    queryKey: homeQueryKeys.search(normalizedQuery),
    staleTime: 30_000,
    queryFn: ({ signal }) => getPublicSearchFn({ data: { query: normalizedQuery }, signal })
  })
}
