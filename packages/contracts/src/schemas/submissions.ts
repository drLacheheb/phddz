import { z } from 'zod'

import { submissionStatusSchema } from './common'

export const SUBMISSION_MAX_FILES = 10
export const SUBMISSION_MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024
export const SUBMISSION_MAX_TOTAL_SIZE_BYTES = 50 * 1024 * 1024
export const SUBMISSION_MAX_NOTE_LENGTH = 4000
export const SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH = 80
export const DEFAULT_CONTRIBUTOR_NAME = 'Anonymous'

export const SUBMISSION_ALLOWED_EXTENSIONS = [
  '.pdf',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.zip'
] as const

export const SUBMISSION_ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/zip',
  'application/x-zip-compressed'
] as const

export const submissionFileReceiptSchema = z.object({
  id: z.string().min(1),
  originalFilename: z.string().min(1),
  mimeType: z.string().min(1),
  fileSizeBytes: z.number().int().nonnegative()
})

export const publicSubmissionReceiptSchema = z.object({
  id: z.string().min(1),
  contributorName: z.string().min(1),
  note: z.string().nullable(),
  status: submissionStatusSchema,
  fileCount: z.number().int().nonnegative(),
  files: z.array(submissionFileReceiptSchema),
  createdAt: z.string()
})

export const textOnlySubmissionBodySchema = z.object({
  contributorName: z.string().max(SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH).optional(),
  note: z.string().max(SUBMISSION_MAX_NOTE_LENGTH).optional()
})

export type SubmissionFileReceiptDto = z.infer<typeof submissionFileReceiptSchema>
export type PublicSubmissionReceiptDto = z.infer<typeof publicSubmissionReceiptSchema>
export type TextOnlySubmissionBodyDto = z.infer<typeof textOnlySubmissionBodySchema>
