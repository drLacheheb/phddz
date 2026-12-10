import { z } from 'zod'

import {
  COURSE_SHEET_CATEGORIES,
  COURSE_TRACKS,
  DOCUMENT_LANGUAGES,
  SEMESTER_CODES,
  SUBMISSION_STATUSES
} from '../types'

export const documentLanguageSchema = z.enum(DOCUMENT_LANGUAGES)

export const examCoefficientSchema = z.union([z.literal(1), z.literal(3)])

export const semesterCodeSchema = z.enum(SEMESTER_CODES)

export const courseSheetCategorySchema = z.enum(COURSE_SHEET_CATEGORIES)

export const courseTrackSchema = z.enum(COURSE_TRACKS)

export const submissionStatusSchema = z.enum(SUBMISSION_STATUSES)

export const healthResponseSchema = z.object({
  status: z.literal('healthy'),
  service: z.literal('phddz-api'),
  timestamp: z.string()
})
