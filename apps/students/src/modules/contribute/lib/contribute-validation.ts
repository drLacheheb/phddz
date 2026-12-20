import {
  SUBMISSION_ALLOWED_EXTENSIONS,
  SUBMISSION_MAX_FILE_SIZE_BYTES,
  SUBMISSION_MAX_FILES,
  SUBMISSION_MAX_TOTAL_SIZE_BYTES,
  type SubmissionMode
} from 'contracts/client'

export type ClientFileValidationErrorCode =
  'unsupportedType' | 'emptyFile' | 'fileTooLarge' | 'tooManyFiles' | 'totalTooLarge'

export interface ClientFileValidationError {
  code: ClientFileValidationErrorCode
  fileName?: string
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${String(bytes)} B`
  }
  const kilobytes = bytes / 1024
  if (kilobytes < 1024) {
    return `${kilobytes.toFixed(1)} KB`
  }
  return `${(kilobytes / 1024).toFixed(2)} MB`
}

export function sumFileSizes(files: readonly File[]): number {
  return files.reduce((total, file) => total + file.size, 0)
}

function hasAllowedExtension(fileName: string): boolean {
  const lower = fileName.trim().toLowerCase()
  return SUBMISSION_ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))
}

function validateSingleClientFile(file: File): ClientFileValidationError | null {
  if (!hasAllowedExtension(file.name)) {
    return { code: 'unsupportedType', fileName: file.name }
  }
  if (file.size === 0) {
    return { code: 'emptyFile', fileName: file.name }
  }
  if (file.size > SUBMISSION_MAX_FILE_SIZE_BYTES) {
    return { code: 'fileTooLarge', fileName: file.name }
  }
  return null
}

function fileIdentityKey(file: File): string {
  return `${file.name}:${String(file.size)}:${String(file.lastModified)}`
}

export function mergeClientFiles(
  current: readonly File[],
  incoming: readonly File[]
): { files: File[]; error: ClientFileValidationError | null } {
  const next = [...current]
  const seen = new Set(current.map(fileIdentityKey))
  let totalBytes = sumFileSizes(current)
  let firstError: ClientFileValidationError | null = null

  for (const file of incoming) {
    const fileError = validateSingleClientFile(file)
    if (fileError) {
      firstError ??= fileError
      continue
    }
    const key = fileIdentityKey(file)
    if (seen.has(key)) {
      continue
    }
    if (next.length >= SUBMISSION_MAX_FILES) {
      firstError ??= { code: 'tooManyFiles' }
      break
    }
    if (totalBytes + file.size > SUBMISSION_MAX_TOTAL_SIZE_BYTES) {
      firstError ??= { code: 'totalTooLarge' }
      continue
    }
    seen.add(key)
    totalBytes += file.size
    next.push(file)
  }

  return { files: next, error: firstError }
}

export function buildContributionFormData(input: {
  mode: SubmissionMode
  contributorName: string
  note: string
  files: readonly File[]
}): FormData {
  const formData = new FormData()
  formData.set('mode', input.mode)
  if (input.contributorName.trim().length > 0) {
    formData.set('contributorName', input.contributorName)
  }
  if (input.mode !== 'files' && input.note.trim().length > 0) {
    formData.set('note', input.note)
  }
  if (input.mode !== 'note') {
    for (const file of input.files) {
      formData.append('files', file)
    }
  }
  return formData
}
