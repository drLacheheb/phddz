import { z } from 'zod'

import { submissionStatusSchema } from './common'
import { paginationMetaSchema, paginationQueryFields } from './pagination'

export const SUBMISSION_MODES = ['files', 'note', 'both'] as const
export const SUBMISSION_MAX_FILES = 10
export const SUBMISSION_MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024
export const SUBMISSION_MAX_TOTAL_SIZE_BYTES = 50 * 1024 * 1024
export const SUBMISSION_MAX_REQUEST_BYTES = SUBMISSION_MAX_TOTAL_SIZE_BYTES + 5 * 1024 * 1024
export const SUBMISSION_MAX_JSON_REQUEST_BYTES = 64 * 1024
export const SUBMISSION_MAX_NOTE_LENGTH = 4000
export const SUBMISSION_MAX_ADMIN_NOTE_LENGTH = 4000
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

export const submissionModeSchema = z.enum(SUBMISSION_MODES, {
  error: 'Select a valid contribution mode (files, note, or both)'
})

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

export const submissionMultipartFieldsSchema = z
  .object({
    mode: submissionModeSchema,
    contributorName: z
      .string()
      .max(
        SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH,
        `Contributor name cannot exceed ${String(SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH)} characters`
      )
      .optional(),
    note: z
      .string()
      .max(
        SUBMISSION_MAX_NOTE_LENGTH,
        `Note cannot exceed ${String(SUBMISSION_MAX_NOTE_LENGTH)} characters`
      )
      .optional()
  })
  .strict()

export const textOnlySubmissionBodySchema = z
  .object({
    mode: z.literal('note', {
      error: 'JSON submissions require mode "note"'
    }),
    contributorName: z
      .string()
      .max(
        SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH,
        `Contributor name cannot exceed ${String(SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH)} characters`
      )
      .optional(),
    note: z
      .string({
        error: 'Enter a note, link, or request before sending'
      })
      .trim()
      .min(1, 'Enter a note, link, or request before sending')
      .max(
        SUBMISSION_MAX_NOTE_LENGTH,
        `Note cannot exceed ${String(SUBMISSION_MAX_NOTE_LENGTH)} characters`
      )
  })
  .strict()

export const adminSubmissionFileSchema = z.object({
  id: z.string().min(1),
  originalFilename: z.string().min(1),
  mimeType: z.string().min(1),
  fileSizeBytes: z.number().int().nonnegative(),
  createdAt: z.string()
})

export const adminSubmissionItemSchema = z.object({
  id: z.string().min(1),
  contributorName: z.string().min(1),
  note: z.string().nullable(),
  status: submissionStatusSchema,
  adminNote: z.string().nullable(),
  fileCount: z.number().int().nonnegative(),
  totalFileSizeBytes: z.number().int().nonnegative(),
  files: z.array(adminSubmissionFileSchema),
  filesPurgedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string()
})

export const adminSubmissionStatusCountsSchema = z.object({
  all: z.number().int().nonnegative(),
  new: z.number().int().nonnegative(),
  reviewed: z.number().int().nonnegative(),
  done: z.number().int().nonnegative(),
  archived: z.number().int().nonnegative()
})

export const adminSubmissionsListQuerySchema = z.object({
  status: submissionStatusSchema.optional(),
  query: z.string().trim().max(200).optional(),
  ...paginationQueryFields
})

export const adminSubmissionsListResponseSchema = z.object({
  items: z.array(adminSubmissionItemSchema),
  counts: adminSubmissionStatusCountsSchema,
  pagination: paginationMetaSchema
})

export const updateAdminSubmissionBodySchema = z
  .object({
    status: submissionStatusSchema.optional(),
    adminNote: z
      .string()
      .max(
        SUBMISSION_MAX_ADMIN_NOTE_LENGTH,
        `Internal curator note cannot exceed ${String(SUBMISSION_MAX_ADMIN_NOTE_LENGTH)} characters`
      )
      .nullable()
      .optional()
  })
  .strict()
  .refine((value) => value.status !== undefined || value.adminNote !== undefined, {
    error: 'Provide a status or internal curator note to update'
  })

export const purgeSubmissionFilesResponseSchema = z.object({
  purgedCount: z.number().int().nonnegative(),
  submission: adminSubmissionItemSchema
})

export type SubmissionMode = z.infer<typeof submissionModeSchema>
export type SubmissionFileReceiptDto = z.infer<typeof submissionFileReceiptSchema>
export type PublicSubmissionReceiptDto = z.infer<typeof publicSubmissionReceiptSchema>
export type SubmissionMultipartFieldsDto = z.infer<typeof submissionMultipartFieldsSchema>
export type TextOnlySubmissionBodyDto = z.infer<typeof textOnlySubmissionBodySchema>
export type AdminSubmissionFileDto = z.infer<typeof adminSubmissionFileSchema>
export type AdminSubmissionItemDto = z.infer<typeof adminSubmissionItemSchema>
export type AdminSubmissionStatusCountsDto = z.infer<typeof adminSubmissionStatusCountsSchema>
export type AdminSubmissionsListQueryInput = z.infer<typeof adminSubmissionsListQuerySchema>
export type AdminSubmissionsListResponseDto = z.infer<typeof adminSubmissionsListResponseSchema>
export type UpdateAdminSubmissionBodyInput = z.infer<typeof updateAdminSubmissionBodySchema>
export type PurgeSubmissionFilesResponseDto = z.infer<typeof purgeSubmissionFilesResponseSchema>
