import { z } from 'zod'

import { coursePackSchema } from './courses'
import { examPaperSchema } from './exams'

const SYMBOL_WORDS: readonly (readonly [RegExp, string])[] = [
  [/\+/g, ' plus '],
  [/#/g, ' sharp '],
  [/&/g, ' and ']
]

/**
 * Builds a deterministic, URL safe ASCII slug from a material name.
 * Examples: `Machine Learning` to `machine-learning`, `C++` to `c-plus-plus`.
 */
export function toMaterialSlug(name: string): string {
  const expanded = SYMBOL_WORDS.reduce(
    (text, [pattern, word]) => text.replaceAll(pattern, word),
    name
  )
  return expanded
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+/g, '')
    .replaceAll(/-+$/g, '')
}

export interface MaterialSlugSource {
  id: string
  name: string
}

/** Falls back to the material ID when the name has no ASCII characters (e.g. Arabic only names). */
export function getMaterialSlug(material: MaterialSlugSource): string {
  return toMaterialSlug(material.name) || material.id
}

export function getMaterialHubPath(material: MaterialSlugSource): string {
  return `/materials/${encodeURIComponent(getMaterialSlug(material))}`
}

export const MATERIAL_DIRECTORY_SCOPES = ['exams', 'courses'] as const
export type MaterialDirectoryScope = (typeof MATERIAL_DIRECTORY_SCOPES)[number]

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
