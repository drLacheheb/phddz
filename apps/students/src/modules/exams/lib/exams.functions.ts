import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { DOCUMENT_LANGUAGES } from 'contracts/client'
import { z } from 'zod'

import { loadPublicExamDetailServer, loadPublicExamsServer } from '@/lib/api.server'
import { publicCatalogCacheMiddleware } from '@/lib/server-fn-cache'
import { normalizeExamsQueryInput, type PublicExamsQueryInput } from '@/modules/exams/lib/exams'

const MAX_QUERY_PAGE_SIZE = 100

function dedupeTrimmed(values: readonly string[]): string[] {
  return Array.from(
    new Set(values.map((entry) => entry.trim()).filter((entry) => entry.length > 0))
  )
}

const examsFiltersSchema = z.object({
  query: z.string().transform((value) => value.trim()),
  universityId: z.string().transform((value) => value.trim()),
  specialtyId: z.string().transform((value) => value.trim()),
  year: z.string().transform((value) => value.trim()),
  coeff: z.enum(['1', '3', '']).catch(''),
  language: z.enum(['', ...DOCUMENT_LANGUAGES]).catch(''),
  materialIds: z.array(z.string()).transform(dedupeTrimmed),
  page: z.number().int().min(1).catch(1)
})

const examsQuerySchema = z
  .object({
    filters: examsFiltersSchema,
    pageSize: z.number().int().min(1).max(MAX_QUERY_PAGE_SIZE).optional().catch(undefined)
  })
  .transform((parsed): PublicExamsQueryInput =>
    normalizeExamsQueryInput(
      parsed.pageSize === undefined
        ? { filters: parsed.filters }
        : { filters: parsed.filters, pageSize: parsed.pageSize }
    )
  )

const detailIdSchema = z.object({
  id: z.string().transform((value) => value.trim())
})

export const getPublicExamsFn = createServerFn({ method: 'GET' })
  .middleware([publicCatalogCacheMiddleware])
  .validator(examsQuerySchema)
  .handler(({ data }) => loadPublicExamsServer(data.filters, data.pageSize, getRequest().signal))

export const getPublicExamDetailFn = createServerFn({ method: 'GET' })
  .middleware([publicCatalogCacheMiddleware])
  .validator(detailIdSchema)
  .handler(({ data }) => loadPublicExamDetailServer(data.id, getRequest().signal))
