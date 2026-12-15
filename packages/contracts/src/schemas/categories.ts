import { z } from 'zod'

export const CATEGORY_KINDS = ['universities', 'materials', 'specialties'] as const
export type CategoryKind = (typeof CATEGORY_KINDS)[number]

export const CATEGORY_MAX_ALIASES = 25
export const CATEGORY_MAX_ALIAS_LENGTH = 80

export const categoryKindSchema = z.enum(CATEGORY_KINDS)

export const categoryNameSchema = z
  .string()
  .trim()
  .min(1, 'Name is required')
  .max(120, 'Name must be 120 characters or fewer')

export const categoryAliasSchema = z
  .string()
  .trim()
  .min(1, 'Alias cannot be empty')
  .max(
    CATEGORY_MAX_ALIAS_LENGTH,
    `Alias must be ${String(CATEGORY_MAX_ALIAS_LENGTH)} characters or fewer`
  )

export const categoryAliasesSchema = z
  .array(categoryAliasSchema)
  .max(
    CATEGORY_MAX_ALIASES,
    `You can add up to ${String(CATEGORY_MAX_ALIASES)} search aliases per category`
  )

export const createCategoryItemSchema = z.object({
  name: categoryNameSchema,
  aliases: categoryAliasesSchema.optional()
})

export const updateCategoryItemSchema = z.object({
  name: categoryNameSchema,
  aliases: categoryAliasesSchema.optional()
})

export const categoryItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  aliases: z.array(z.string()),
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
