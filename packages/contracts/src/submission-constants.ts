export const SUBMISSION_MODES = ['files', 'note', 'both'] as const
export type SubmissionMode = (typeof SUBMISSION_MODES)[number]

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
