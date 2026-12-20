import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'

import { loadPublicMaterialHubServer, loadPublicMaterialsServer } from '@/lib/api.server'
import { withPublicServerFnCache } from '@/lib/server-fn-cache.server'

const slugInputSchema = z.object({
  slug: z.string().transform((value) => value.trim())
})

/** Fetches the public materials directory via the server. */
export const getPublicMaterialsFn = createServerFn({ method: 'GET' }).handler(() =>
  withPublicServerFnCache(() => loadPublicMaterialsServer(getRequest().signal))
)

/** Fetches a public material hub (linked exams and course packs) via the server (null on 404). */
export const getPublicMaterialHubFn = createServerFn({ method: 'GET' })
  .validator((input: { slug: string }) => slugInputSchema.parse(input))
  .handler(({ data }) =>
    withPublicServerFnCache(() => loadPublicMaterialHubServer(data.slug, getRequest().signal))
  )
