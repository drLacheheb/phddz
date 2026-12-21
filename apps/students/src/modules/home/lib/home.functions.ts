import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'

import { loadPublicDiscoveryServer, loadPublicSearchServer } from '@/lib/api.server'

const searchInputSchema = z.object({
  query: z.string().transform((value) => value.trim())
})

export const getPublicDiscoveryFn = createServerFn({ method: 'GET' }).handler(() =>
  loadPublicDiscoveryServer(getRequest().signal)
)

export const getPublicSearchFn = createServerFn({ method: 'GET' })
  .validator(searchInputSchema)
  .handler(({ data }) => loadPublicSearchServer(data.query, getRequest().signal))
