import { z } from 'zod'

import {
  courseSheetCategorySchema,
  courseTrackSchema,
  documentLanguageSchema,
  semesterCodeSchema
} from './common'
import { publicCategoryFacetSchema, publicLanguageFacetSchema } from './exams'
import { paginationMetaSchema, paginationQueryFields } from './pagination'

export const COURSE_ACADEMIC_YEAR_MIN = 2010

export function getCourseAcademicYearMax(referenceDate: Date = new Date()): number {
  return referenceDate.getFullYear()
}

export function getDefaultAcademicYear(referenceDate: Date = new Date()): string {
  const year = referenceDate.getFullYear()
  if (referenceDate.getMonth() >= 8) {
    return `${String(year)}/${String(year + 1)}`
  }
  return `${String(year - 1)}/${String(year)}`
}

export function isValidAcademicYear(value: string, referenceDate: Date = new Date()): boolean {
  const match = /^(\d{4})\/(\d{4})$/.exec(value.trim())
  if (!match) {
    return false
  }

  const startYear = Number(match[1])
  const endYear = Number(match[2])
  const maxStartYear = getCourseAcademicYearMax(referenceDate)

  return (
    Number.isInteger(startYear) &&
    Number.isInteger(endYear) &&
    endYear === startYear + 1 &&
    startYear >= COURSE_ACADEMIC_YEAR_MIN &&
    startYear <= maxStartYear
  )
}

export const academicYearSchema = z
  .string()
  .trim()
  .superRefine((value, ctx) => {
    if (!isValidAcademicYear(value)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Academic year must use YYYY/YYYY format (e.g. 2024/2025)'
      })
    }
  })

export const courseSheetTitleSchema = z
  .string()
  .trim()
  .min(1, 'Sheet title is required')
  .max(160, 'Sheet title must be 160 characters or fewer')

export const courseSheetSchema = z.object({
  id: z.string(),
  coursePackId: z.string(),
  category: courseSheetCategorySchema,
  title: z.string(),
  displayOrder: z.number().int().nonnegative(),
  fileSizeBytes: z.number().int().nonnegative(),
  downloadFilename: z.string(),
  createdAt: z.string(),
  updatedAt: z.string()
})

export const coursePackCountsSchema = z.object({
  cours: z.number().int().nonnegative(),
  td: z.number().int().nonnegative(),
  tp: z.number().int().nonnegative(),
  total: z.number().int().nonnegative()
})

export const coursePackSchema = z.object({
  id: z.string(),
  universityId: z.string(),
  universityName: z.string(),
  materialId: z.string(),
  materialName: z.string(),
  semester: semesterCodeSchema,
  academicYear: z.string(),
  language: documentLanguageSchema,
  track: courseTrackSchema.nullable(),
  counts: coursePackCountsSchema,
  createdAt: z.string(),
  updatedAt: z.string()
})

export const coursePackDetailSchema = coursePackSchema.extend({
  sheets: z.array(courseSheetSchema)
})

export const coursePackMetadataSchema = z.object({
  universityId: z.string().trim().min(1, 'Select a university'),
  materialId: z.string().trim().min(1, 'Select a material'),
  semester: semesterCodeSchema,
  academicYear: academicYearSchema,
  language: documentLanguageSchema,
  track: courseTrackSchema
    .nullable()
    .optional()
    .transform((value) => value ?? null)
})

export const coursePackFilterSchema = z.object({
  query: z.string().trim().optional(),
  universityId: z.string().trim().optional(),
  materialId: z.string().trim().optional(),
  semester: semesterCodeSchema.optional(),
  academicYear: academicYearSchema.optional(),
  language: documentLanguageSchema.optional(),
  track: courseTrackSchema.optional(),
  hasCategory: courseSheetCategorySchema.optional(),
  requiredCategories: z.array(courseSheetCategorySchema).optional(),
  ...paginationQueryFields
})

export const publicAcademicYearFacetSchema = z.object({
  academicYear: z.string(),
  count: z.number().int().positive()
})

export const publicSemesterFacetSchema = z.object({
  semester: semesterCodeSchema,
  count: z.number().int().positive()
})

export const publicSheetCategoryFacetSchema = z.object({
  category: courseSheetCategorySchema,
  count: z.number().int().positive()
})

export const publicCoursePackFacetsSchema = z.object({
  totalPacks: z.number().int().nonnegative(),
  universities: z.array(publicCategoryFacetSchema),
  materials: z.array(publicCategoryFacetSchema),
  academicYears: z.array(publicAcademicYearFacetSchema),
  semesters: z.array(publicSemesterFacetSchema),
  languages: z.array(publicLanguageFacetSchema),
  categories: z.array(publicSheetCategoryFacetSchema)
})

export const publicCoursePackListResponseSchema = z.object({
  items: z.array(coursePackSchema),
  facets: publicCoursePackFacetsSchema,
  pagination: paginationMetaSchema
})

export const adminCoursePackListResponseSchema = z.object({
  items: z.array(coursePackSchema),
  pagination: paginationMetaSchema,
  totalCount: z.number().int().nonnegative(),
  availableAcademicYears: z.array(z.string())
})

export const courseSheetUpdateSchema = z.object({
  title: courseSheetTitleSchema
})

export const reorderCourseSheetsSchema = z.object({
  category: courseSheetCategorySchema,
  sheetIds: z.array(z.string().trim().min(1)).min(1, 'Provide at least one sheet ID')
})

export type CourseSheetDto = z.infer<typeof courseSheetSchema>
export type CoursePackCountsDto = z.infer<typeof coursePackCountsSchema>
export type CoursePackDto = z.infer<typeof coursePackSchema>
export type CoursePackDetailDto = z.infer<typeof coursePackDetailSchema>
export type CoursePackMetadataInput = z.infer<typeof coursePackMetadataSchema>
export type CoursePackFilterInput = z.infer<typeof coursePackFilterSchema>
export type CourseSheetUpdateInput = z.infer<typeof courseSheetUpdateSchema>
export type ReorderCourseSheetsInput = z.infer<typeof reorderCourseSheetsSchema>
export type PublicAcademicYearFacetDto = z.infer<typeof publicAcademicYearFacetSchema>
export type PublicSemesterFacetDto = z.infer<typeof publicSemesterFacetSchema>
export type PublicSheetCategoryFacetDto = z.infer<typeof publicSheetCategoryFacetSchema>
export type PublicCoursePackFacetsDto = z.infer<typeof publicCoursePackFacetsSchema>
export type PublicCoursePackListResponseDto = z.infer<typeof publicCoursePackListResponseSchema>
export type AdminCoursePackListResponseDto = z.infer<typeof adminCoursePackListResponseSchema>
