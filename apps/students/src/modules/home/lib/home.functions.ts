import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'

import { loadPublicDiscoveryServer, loadPublicSearchServer } from '@/lib/api.server'

const searchInputSchema = z.object({
  query: z.string().transform((value) => value.trim())
})

/** Fetches landing hub KPI totals, spotlight materials, and recent items via the server. */
export const getPublicDiscoveryFn = createServerFn({ method: 'GET' }).handler(() =>
  loadPublicDiscoveryServer(getRequest().signal)
)

/** Searches across exams, courses, and materials via the server. */
export const getPublicSearchFn = createServerFn({ method: 'GET' })
  .validator((input: { query: string }) => searchInputSchema.parse(input))
  .handler(({ data }) => loadPublicSearchServer(data.query, getRequest().signal))
