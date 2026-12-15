import {
  DEFAULT_CONTRIBUTOR_NAME,
  SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH,
  SUBMISSION_MAX_FILE_SIZE_BYTES,
  SUBMISSION_MAX_FILES,
  SUBMISSION_MAX_NOTE_LENGTH,
  SUBMISSION_MAX_TOTAL_SIZE_BYTES,
  SUBMISSION_MODES,
  type SubmissionMode
} from 'contracts'

import { DomainError } from '../errors/DomainError'

export interface SubmissionFilePayload {
  fileName: string
  mimeType: string
  bytes: Uint8Array
}

export interface ValidatedSubmissionFile {
  originalFilename: string
  extension: '.pdf' | '.jpg' | '.png' | '.webp' | '.zip'
  mimeType: string
  bytes: Uint8Array
  fileSizeBytes: number
}

interface FileTypeRule {
  extensions: readonly string[]
  canonicalExtension: ValidatedSubmissionFile['extension']
  canonicalMimeType: string
  allowedMimeTypes: readonly string[]
  matchesMagicBytes: (bytes: Uint8Array) => boolean
}

function startsWithBytes(bytes: Uint8Array, prefix: readonly number[]): boolean {
  if (bytes.byteLength < prefix.length) {
    return false
  }
  return prefix.every((expected, index) => bytes[index] === expected)
}

function isWebpBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12) {
    return false
  }
  const isRiff = startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46])
  const isWebp = bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  return isRiff && isWebp
}

function isZipBytes(bytes: Uint8Array): boolean {
  return (
    startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04]) ||
    startsWithBytes(bytes, [0x50, 0x4b, 0x05, 0x06])
  )
}

const FILE_TYPE_RULES: readonly FileTypeRule[] = [
  {
    extensions: ['.pdf'],
    canonicalExtension: '.pdf',
    canonicalMimeType: 'application/pdf',
    allowedMimeTypes: ['', 'application/pdf', 'application/x-pdf', 'application/octet-stream'],
    matchesMagicBytes: (bytes) => startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])
  },
  {
    extensions: ['.jpg', '.jpeg'],
    canonicalExtension: '.jpg',
    canonicalMimeType: 'image/jpeg',
    allowedMimeTypes: ['', 'image/jpeg', 'image/jpg', 'application/octet-stream'],
    matchesMagicBytes: (bytes) => startsWithBytes(bytes, [0xff, 0xd8, 0xff])
  },
  {
    extensions: ['.png'],
    canonicalExtension: '.png',
    canonicalMimeType: 'image/png',
    allowedMimeTypes: ['', 'image/png', 'application/octet-stream'],
    matchesMagicBytes: (bytes) =>
      startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  },
  {
    extensions: ['.webp'],
    canonicalExtension: '.webp',
    canonicalMimeType: 'image/webp',
    allowedMimeTypes: ['', 'image/webp', 'application/octet-stream'],
    matchesMagicBytes: isWebpBytes
  },
  {
    extensions: ['.zip'],
    canonicalExtension: '.zip',
    canonicalMimeType: 'application/zip',
    allowedMimeTypes: [
      '',
      'application/zip',
      'application/x-zip-compressed',
      'multipart/x-zip',
      'application/octet-stream'
    ],
    matchesMagicBytes: isZipBytes
  }
]

function extractLowerExtension(fileName: string): string {
  const trimmed = fileName.trim().toLowerCase()
  const dotIndex = trimmed.lastIndexOf('.')
  if (dotIndex <= 0 || dotIndex === trimmed.length - 1) {
    return ''
  }
  return trimmed.slice(dotIndex)
}

export function sanitizeSubmissionFilename(rawFileName: string): string {
  const baseName = rawFileName.split(/[\\/]/).pop() ?? ''
  const cleaned = baseName
    .split('')
    .filter((char) => {
      const code = char.charCodeAt(0)
      return code >= 32 && code !== 127
    })
    .join('')
    .trim()
  return cleaned.length > 0 ? cleaned.slice(0, 180) : 'attachment'
}

export function normalizeContributorName(rawName: string | null | undefined): string {
  const trimmed = (rawName ?? '').trim()
  if (trimmed.length === 0) {
    return DEFAULT_CONTRIBUTOR_NAME
  }
  if (trimmed.length > SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH) {
    throw new DomainError(
      'VALIDATION',
      `Contributor name cannot exceed ${String(SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH)} characters`
    )
  }
  return trimmed
}

export function normalizeSubmissionNote(rawNote: string | null | undefined): string | null {
  const trimmed = (rawNote ?? '').trim()
  if (trimmed.length === 0) {
    return null
  }
  if (trimmed.length > SUBMISSION_MAX_NOTE_LENGTH) {
    throw new DomainError(
      'VALIDATION',
      `Note cannot exceed ${String(SUBMISSION_MAX_NOTE_LENGTH)} characters`
    )
  }
  return trimmed
}

export function validateSubmissionFile(payload: SubmissionFilePayload): ValidatedSubmissionFile {
  const safeName = sanitizeSubmissionFilename(payload.fileName)
  if (payload.bytes.byteLength === 0) {
    throw new DomainError('VALIDATION', `File "${safeName}" is empty`)
  }
  if (payload.bytes.byteLength > SUBMISSION_MAX_FILE_SIZE_BYTES) {
    throw new DomainError(
      'PAYLOAD_TOO_LARGE',
      `File "${safeName}" exceeds the 25 MB per-file limit`
    )
  }

  const ext = extractLowerExtension(safeName)
  const rule = FILE_TYPE_RULES.find((candidate) => candidate.extensions.includes(ext))
  const normalizedMime = payload.mimeType.trim().toLowerCase()
  if (!rule?.allowedMimeTypes.includes(normalizedMime)) {
    throw new DomainError(
      'VALIDATION',
      `Unsupported file type for "${safeName}". Allowed types: PDF, JPG, PNG, WebP, and ZIP.`
    )
  }

  if (!rule.matchesMagicBytes(payload.bytes)) {
    throw new DomainError(
      'VALIDATION',
      `File "${safeName}" does not match a valid ${rule.canonicalExtension.slice(1).toUpperCase()} document`
    )
  }

  return {
    originalFilename: safeName,
    extension: rule.canonicalExtension,
    mimeType: rule.canonicalMimeType,
    bytes: payload.bytes,
    fileSizeBytes: payload.bytes.byteLength
  }
}

export function validateSubmissionFiles(
  files: readonly SubmissionFilePayload[]
): ValidatedSubmissionFile[] {
  if (files.length > SUBMISSION_MAX_FILES) {
    throw new DomainError(
      'VALIDATION',
      `You can upload up to ${String(SUBMISSION_MAX_FILES)} files per submission`
    )
  }

  const validated: ValidatedSubmissionFile[] = []
  let totalBytes = 0
  for (const file of files) {
    const item = validateSubmissionFile(file)
    totalBytes += item.fileSizeBytes
    if (totalBytes > SUBMISSION_MAX_TOTAL_SIZE_BYTES) {
      throw new DomainError('PAYLOAD_TOO_LARGE', 'Total upload size exceeds the 50 MB limit')
    }
    validated.push(item)
  }

  return validated
}

export function assertValidSubmissionMode(mode: unknown): asserts mode is SubmissionMode {
  if (typeof mode !== 'string' || !(SUBMISSION_MODES as readonly string[]).includes(mode)) {
    throw new DomainError('VALIDATION', 'Select a valid contribution mode (files, note, or both)')
  }
}

function assertFilesOnlyMode(note: string | null, fileCount: number): void {
  if (note !== null) {
    throw new DomainError('VALIDATION', 'Notes are not allowed in files-only mode')
  }
  if (fileCount === 0) {
    throw new DomainError('VALIDATION', 'Attach at least one file before sending')
  }
}

function assertNoteOnlyMode(note: string | null, fileCount: number): void {
  if (fileCount > 0) {
    throw new DomainError('VALIDATION', 'Files are not allowed in text-only mode')
  }
  if (note === null) {
    throw new DomainError('VALIDATION', 'Enter a note, link, or request before sending')
  }
}

function assertBothMode(note: string | null, fileCount: number): void {
  if (fileCount === 0 && note === null) {
    throw new DomainError(
      'VALIDATION',
      'Attach at least one file and enter a note or link before sending'
    )
  }
  if (fileCount === 0) {
    throw new DomainError('VALIDATION', 'Attach at least one file before sending')
  }
  if (note === null) {
    throw new DomainError('VALIDATION', 'Enter a note, link, or request before sending')
  }
}

export function assertSubmissionMatchesMode(
  mode: SubmissionMode,
  note: string | null,
  files: readonly ValidatedSubmissionFile[]
): void {
  assertValidSubmissionMode(mode)
  switch (mode) {
    case 'files':
      assertFilesOnlyMode(note, files.length)
      return
    case 'note':
      assertNoteOnlyMode(note, files.length)
      return
    case 'both':
      assertBothMode(note, files.length)
  }
}
