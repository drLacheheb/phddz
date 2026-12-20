import { z } from 'zod'

import { MATERIAL_DIRECTORY_SCOPES } from '../material-slugs'
import { coursePackSchema } from './courses'
import { examPaperSchema } from './exams'

export * from '../material-slugs'

export const materialDirectoryScopeSchema = z.enum(MATERIAL_DIRECTORY_SCOPES)

export const publicMaterialSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  examCount: z.number().int().nonnegative(),
  coursePackCount: z.number().int().nonnegative(),
  updatedAt: z.string()
})

export const publicMaterialListFilterSchema = z.object({
  query: z.string().trim().optional(),
  only: materialDirectoryScopeSchema.optional()
})

export const publicMaterialListResponseSchema = z.object({
  items: z.array(publicMaterialSummarySchema),
  totalMaterials: z.number().int().nonnegative()
})

export const publicMaterialHubResponseSchema = z.object({
  material: publicMaterialSummarySchema,
  exams: z.array(examPaperSchema),
  coursePacks: z.array(coursePackSchema)
})

export type PublicMaterialSummaryDto = z.infer<typeof publicMaterialSummarySchema>
export type PublicMaterialListFilterInput = z.infer<typeof publicMaterialListFilterSchema>
export type PublicMaterialListResponseDto = z.infer<typeof publicMaterialListResponseSchema>
export type PublicMaterialHubResponseDto = z.infer<typeof publicMaterialHubResponseSchema>
