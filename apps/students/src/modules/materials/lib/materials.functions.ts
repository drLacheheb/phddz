import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'

import { loadPublicMaterialHubServer, loadPublicMaterialsServer } from '@/lib/api.server'

const slugInputSchema = z.object({
  slug: z.string().transform((value) => value.trim())
})

export const getPublicMaterialsFn = createServerFn({ method: 'GET' }).handler(() =>
  loadPublicMaterialsServer(getRequest().signal)
)

export const getPublicMaterialHubFn = createServerFn({ method: 'GET' })
  .validator(slugInputSchema)
  .handler(({ data }) => loadPublicMaterialHubServer(data.slug, getRequest().signal))
