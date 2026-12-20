import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'

import { loadPublicMaterialHubServer, loadPublicMaterialsServer } from '@/lib/api.server'
import { publicCatalogCacheMiddleware } from '@/lib/server-fn-cache'

const slugInputSchema = z.object({
  slug: z.string().transform((value) => value.trim())
})

export const getPublicMaterialsFn = createServerFn({ method: 'GET' })
  .middleware([publicCatalogCacheMiddleware])
  .handler(() => loadPublicMaterialsServer(getRequest().signal))

export const getPublicMaterialHubFn = createServerFn({ method: 'GET' })
  .middleware([publicCatalogCacheMiddleware])
  .validator((input: { slug: string }) => slugInputSchema.parse(input))
  .handler(({ data }) => loadPublicMaterialHubServer(data.slug, getRequest().signal))
