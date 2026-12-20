import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'

import { loadPublicDiscoveryServer, loadPublicSearchServer } from '@/lib/api.server'
import { PUBLIC_SEARCH_CACHE_CONTROL } from '@/lib/cache-control'
import { withPublicServerFnCache } from '@/lib/server-fn-cache.server'

const searchInputSchema = z.object({
  query: z.string().transform((value) => value.trim())
})

/** Fetches landing hub KPI totals, spotlight materials, and recent items via the server. */
export const getPublicDiscoveryFn = createServerFn({ method: 'GET' }).handler(() =>
  withPublicServerFnCache(() => loadPublicDiscoveryServer(getRequest().signal))
)

/** Searches across exams, courses, and materials via the server. */
export const getPublicSearchFn = createServerFn({ method: 'GET' })
  .validator((input: { query: string }) => searchInputSchema.parse(input))
  .handler(({ data }) =>
    withPublicServerFnCache(
      () => loadPublicSearchServer(data.query, getRequest().signal),
      PUBLIC_SEARCH_CACHE_CONTROL
    )
  )
