import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { COURSE_SHEET_CATEGORIES, DOCUMENT_LANGUAGES, SEMESTER_CODES } from 'contracts/client'
import { z } from 'zod'

import { loadPublicCourseDetailServer, loadPublicCoursesServer } from '@/lib/api.server'
import { publicCatalogCacheMiddleware } from '@/lib/server-fn-cache'
import {
  normalizeCoursesQueryInput,
  type PublicCoursesQueryInput
} from '@/modules/courses/lib/courses'

const MAX_QUERY_PAGE_SIZE = 100
const VALID_SHEET_CATEGORIES = new Set<string>(COURSE_SHEET_CATEGORIES)

function normalizeCategories(
  values: readonly string[]
): PublicCoursesQueryInput['filters']['requiredCategories'] {
  return Array.from(
    new Set(values.map((entry) => entry.trim()).filter((entry) => entry.length > 0))
  ).filter((entry): entry is PublicCoursesQueryInput['filters']['requiredCategories'][number] =>
    VALID_SHEET_CATEGORIES.has(entry)
  )
}

const coursesFiltersSchema = z.object({
  query: z.string().transform((value) => value.trim()),
  universityId: z.string().transform((value) => value.trim()),
  materialId: z.string().transform((value) => value.trim()),
  semester: z.enum(['', ...SEMESTER_CODES]).catch(''),
  academicYear: z.string().transform((value) => value.trim()),
  language: z.enum(['', ...DOCUMENT_LANGUAGES]).catch(''),
  requiredCategories: z.array(z.string()).transform(normalizeCategories),
  page: z.number().int().min(1).catch(1)
})

const coursesQuerySchema = z.object({
  filters: coursesFiltersSchema,
  pageSize: z.number().int().min(1).max(MAX_QUERY_PAGE_SIZE).optional().catch(undefined)
})

const detailIdSchema = z.object({
  id: z.string().transform((value) => value.trim())
})

function parseCoursesQueryInputServer(input: PublicCoursesQueryInput): PublicCoursesQueryInput {
  const parsed = coursesQuerySchema.parse(input)
  return normalizeCoursesQueryInput(
    parsed.pageSize === undefined
      ? { filters: parsed.filters }
      : { filters: parsed.filters, pageSize: parsed.pageSize }
  )
}

export const getPublicCoursesFn = createServerFn({ method: 'GET' })
  .middleware([publicCatalogCacheMiddleware])
  .validator((input: PublicCoursesQueryInput) => parseCoursesQueryInputServer(input))
  .handler(({ data }) => loadPublicCoursesServer(data.filters, data.pageSize, getRequest().signal))

export const getPublicCourseDetailFn = createServerFn({ method: 'GET' })
  .middleware([publicCatalogCacheMiddleware])
  .validator((input: { id: string }) => detailIdSchema.parse(input))
  .handler(({ data }) => loadPublicCourseDetailServer(data.id, getRequest().signal))
