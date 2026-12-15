import {
  SUBMISSION_MAX_ADMIN_NOTE_LENGTH,
  SUBMISSION_STATUSES,
  type SubmissionStatus
} from 'contracts'

import { DomainError } from '../errors/DomainError'
import { normalizeSearchText, tokenizeSearchQuery } from '../search/searchMatching'

export interface SubmissionSearchCandidate {
  contributorName: string
  note: string | null
  adminNote: string | null
  filenames: readonly string[]
}

export function assertValidSubmissionStatus(status: unknown): asserts status is SubmissionStatus {
  if (typeof status !== 'string' || !(SUBMISSION_STATUSES as readonly string[]).includes(status)) {
    throw new DomainError(
      'VALIDATION',
      'Select a valid submission status (new, reviewed, done, or archived)'
    )
  }
}

export function normalizeAdminNote(rawNote: string | null | undefined): string | null {
  const trimmed = (rawNote ?? '').trim()
  if (trimmed.length === 0) {
    return null
  }
  if (trimmed.length > SUBMISSION_MAX_ADMIN_NOTE_LENGTH) {
    throw new DomainError(
      'VALIDATION',
      `Internal curator note cannot exceed ${String(SUBMISSION_MAX_ADMIN_NOTE_LENGTH)} characters`
    )
  }
  return trimmed
}

export function buildSafeDownloadFilename(rawFilename: string, fallback = 'attachment'): string {
  const baseName = rawFilename.split(/[\\/]/).pop() ?? ''
  const asciiSafe = baseName
    .split('')
    .filter((char) => {
      const code = char.charCodeAt(0)
      return code >= 32 && code < 127
    })
    .join('')
    .replace(/["\\;]/g, '_')
    .trim()

  return asciiSafe.length > 0 ? asciiSafe.slice(0, 180) : fallback
}

function slugifyArchivePart(rawValue: string): string {
  const ascii = rawValue.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const cleaned = ascii
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
  return cleaned.length > 0 ? cleaned.slice(0, 32) : 'anonymous'
}

export function buildSubmissionArchiveFilename(
  submissionId: string,
  contributorName: string
): string {
  const slug = slugifyArchivePart(contributorName)
  const shortId = submissionId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'files'
  return `submission_${slug}_${shortId}.zip`
}

export function matchesSubmissionSearchQuery(
  candidate: SubmissionSearchCandidate,
  rawQuery: string | undefined
): boolean {
  const tokens = tokenizeSearchQuery(rawQuery ?? '')
  if (tokens.length === 0) {
    return true
  }

  const haystack = normalizeSearchText(
    [
      candidate.contributorName,
      candidate.note ?? '',
      candidate.adminNote ?? '',
      ...candidate.filenames
    ].join(' ')
  )

  return tokens.every((token) => haystack.includes(token))
}
