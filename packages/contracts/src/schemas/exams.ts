import { z } from 'zod'

import { documentLanguageSchema, examCoefficientSchema } from './common'
import { paginationMetaSchema, paginationQueryFields } from './pagination'

export const EXAM_YEAR_MIN = 2017

export function getExamYearMax(referenceDate: Date = new Date()): number {
  return referenceDate.getFullYear()
}

export function isValidExamYear(year: number, referenceDate: Date = new Date()): boolean {
  return Number.isInteger(year) && year >= EXAM_YEAR_MIN && year <= getExamYearMax(referenceDate)
}

function parseYearInput(value: unknown): unknown {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed.length === 0 ? Number.NaN : Number(trimmed)
  }
  if (typeof value === 'number') {
    return value
  }
  return Number.NaN
}

export const examYearSchema = z.preprocess(
  parseYearInput,
  z
    .number({ error: 'Year must be a valid number' })
    .int('Year must be a whole number')
    .min(EXAM_YEAR_MIN, `Year must be ${String(EXAM_YEAR_MIN)} or later`)
    .superRefine((year, ctx) => {
      const maxYear = getExamYearMax()
      if (year > maxYear) {
        ctx.addIssue({
          code: 'custom',
          message: `Year must be ${String(maxYear)} or earlier`
        })
      }
    })
)

export const examPaperMaterialSchema = z.object({
  id: z.string(),
  name: z.string()
})

export const examPaperSchema = z.object({
  id: z.string(),
  universityId: z.string(),
  universityName: z.string(),
  specialtyId: z.string(),
  specialtyName: z.string(),
  year: z.number().int(),
  coeff: examCoefficientSchema,
  language: documentLanguageSchema,
  materials: z.array(examPaperMaterialSchema),
  fileSizeBytes: z.number().int().nonnegative(),
  downloadFilename: z.string(),
  createdAt: z.string(),
  updatedAt: z.string()
})

export const examPaperMetadataSchema = z.object({
  universityId: z.string().trim().min(1, 'Select a university'),
  specialtyId: z.string().trim().min(1, 'Select a specialty'),
  year: examYearSchema,
  coeff: z.coerce.number().pipe(examCoefficientSchema),
  language: documentLanguageSchema,
  materialIds: z.array(z.string().trim().min(1)).min(1, 'Select at least one material')
})

export const examPaperFilterSchema = z.object({
  query: z.string().trim().optional(),
  universityId: z.string().trim().optional(),
  specialtyId: z.string().trim().optional(),
  materialId: z.string().trim().optional(),
  materialIds: z.array(z.string().trim().min(1)).optional(),
  year: examYearSchema.optional(),
  coeff: z.coerce.number().pipe(examCoefficientSchema).optional(),
  language: documentLanguageSchema.optional(),
  ...paginationQueryFields
})

export const publicCategoryFacetSchema = z.object({
  id: z.string(),
  name: z.string(),
  count: z.number().int().positive()
})

export const publicYearFacetSchema = z.object({
  year: z.number().int(),
  count: z.number().int().positive()
})

export const publicCoeffFacetSchema = z.object({
  coeff: examCoefficientSchema,
  count: z.number().int().positive()
})

export const publicLanguageFacetSchema = z.object({
  language: documentLanguageSchema,
  count: z.number().int().positive()
})

export const publicExamFacetsSchema = z.object({
  totalPapers: z.number().int().nonnegative(),
  universities: z.array(publicCategoryFacetSchema),
  specialties: z.array(publicCategoryFacetSchema),
  materials: z.array(publicCategoryFacetSchema),
  years: z.array(publicYearFacetSchema),
  coeffs: z.array(publicCoeffFacetSchema),
  languages: z.array(publicLanguageFacetSchema)
})

export const publicExamListResponseSchema = z.object({
  items: z.array(examPaperSchema),
  facets: publicExamFacetsSchema,
  pagination: paginationMetaSchema
})

export const adminExamListResponseSchema = z.object({
  items: z.array(examPaperSchema),
  pagination: paginationMetaSchema,
  totalCount: z.number().int().nonnegative(),
  availableYears: z.array(z.number().int())
})

export const publicExamDetailResponseSchema = z.object({
  exam: examPaperSchema,
  companion: examPaperSchema.nullable()
})

export type ExamPaperMaterialDto = z.infer<typeof examPaperMaterialSchema>
export type ExamPaperDto = z.infer<typeof examPaperSchema>
export type ExamPaperMetadataInput = z.infer<typeof examPaperMetadataSchema>
export type ExamPaperFilterInput = z.infer<typeof examPaperFilterSchema>
export type PublicCategoryFacetDto = z.infer<typeof publicCategoryFacetSchema>
export type PublicYearFacetDto = z.infer<typeof publicYearFacetSchema>
export type PublicCoeffFacetDto = z.infer<typeof publicCoeffFacetSchema>
export type PublicLanguageFacetDto = z.infer<typeof publicLanguageFacetSchema>
export type PublicExamFacetsDto = z.infer<typeof publicExamFacetsSchema>
export type PublicExamListResponseDto = z.infer<typeof publicExamListResponseSchema>
export type AdminExamListResponseDto = z.infer<typeof adminExamListResponseSchema>
export type PublicExamDetailResponseDto = z.infer<typeof publicExamDetailResponseSchema>
