import { z } from 'zod'

export const CATEGORY_KINDS = ['universities', 'materials', 'specialties'] as const
export type CategoryKind = (typeof CATEGORY_KINDS)[number]

export const categoryKindSchema = z.enum(CATEGORY_KINDS)

export const categoryNameSchema = z
  .string()
  .trim()
  .min(1, 'Name is required')
  .max(120, 'Name must be 120 characters or fewer')

export const createCategoryItemSchema = z.object({
  name: categoryNameSchema
})

export const updateCategoryItemSchema = z.object({
  name: categoryNameSchema
})

export const categoryItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  linkedPapersCount: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string()
})

export const categoryCatalogSchema = z.object({
  universities: z.array(categoryItemSchema),
  materials: z.array(categoryItemSchema),
  specialties: z.array(categoryItemSchema)
})

export type CreateCategoryItemInput = z.infer<typeof createCategoryItemSchema>
export type UpdateCategoryItemInput = z.infer<typeof updateCategoryItemSchema>
export type CategoryItemDto = z.infer<typeof categoryItemSchema>
export type CategoryCatalogDto = z.infer<typeof categoryCatalogSchema>
