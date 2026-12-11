import { z } from 'zod'

import { coursePackSchema } from './courses'
import { examPaperSchema } from './exams'
import { publicMaterialSummarySchema } from './materials'

export const archiveTotalsSchema = z.object({
  exams: z.number().int().nonnegative(),
  coursePacks: z.number().int().nonnegative(),
  universities: z.number().int().nonnegative(),
  materials: z.number().int().nonnegative()
})

export const recentExamArchiveItemSchema = z.object({
  kind: z.literal('exam'),
  exam: examPaperSchema
})

export const recentCoursePackArchiveItemSchema = z.object({
  kind: z.literal('coursePack'),
  pack: coursePackSchema
})

export const recentArchiveItemSchema = z.discriminatedUnion('kind', [
  recentExamArchiveItemSchema,
  recentCoursePackArchiveItemSchema
])

export const activeUniversitySummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  examCount: z.number().int().nonnegative(),
  coursePackCount: z.number().int().nonnegative(),
  resourceCount: z.number().int().nonnegative()
})

export const publicDiscoveryResponseSchema = z.object({
  totals: archiveTotalsSchema,
  activeMaterials: z.array(publicMaterialSummarySchema),
  activeUniversities: z.array(activeUniversitySummarySchema),
  recentItems: z.array(recentArchiveItemSchema)
})

export const publicSearchFilterSchema = z.object({
  query: z.string().trim().max(120, 'Search query must be 120 characters or fewer').default('')
})

export const publicSearchResponseSchema = z.object({
  query: z.string(),
  exams: z.array(examPaperSchema),
  coursePacks: z.array(coursePackSchema),
  materials: z.array(publicMaterialSummarySchema)
})

export type ArchiveTotalsDto = z.infer<typeof archiveTotalsSchema>
export type RecentArchiveItemDto = z.infer<typeof recentArchiveItemSchema>
export type ActiveUniversitySummaryDto = z.infer<typeof activeUniversitySummarySchema>
export type PublicDiscoveryResponseDto = z.infer<typeof publicDiscoveryResponseSchema>
export type PublicSearchFilterInput = z.infer<typeof publicSearchFilterSchema>
export type PublicSearchResponseDto = z.infer<typeof publicSearchResponseSchema>
