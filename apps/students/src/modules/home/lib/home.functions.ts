import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'

import { loadPublicDiscoveryServer, loadPublicSearchServer } from '@/lib/api.server'
import { publicCatalogCacheMiddleware, publicSearchCacheMiddleware } from '@/lib/server-fn-cache'

const searchInputSchema = z.object({
  query: z.string().transform((value) => value.trim())
})

export const getPublicDiscoveryFn = createServerFn({ method: 'GET' })
  .middleware([publicCatalogCacheMiddleware])
  .handler(() => loadPublicDiscoveryServer(getRequest().signal))

export const getPublicSearchFn = createServerFn({ method: 'GET' })
  .middleware([publicSearchCacheMiddleware])
  .validator((input: { query: string }) => searchInputSchema.parse(input))
  .handler(({ data }) => loadPublicSearchServer(data.query, getRequest().signal))
