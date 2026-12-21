import { SUBMISSION_MAX_FILES, type SubmissionMode } from 'contracts/client'
import type { useTranslation } from 'react-i18next'

import type { ClientFileValidationError } from './contribute-validation'
import { SubmissionApiError } from './submissions-client'

type TranslateFn = ReturnType<typeof useTranslation>['t']

type MissingInput = 'missingFiles' | 'missingNote' | 'missingBoth'

export type ContributionError =
  | ClientFileValidationError
  | { code: MissingInput | 'generic' }
  | { code: 'invalidFormat'; fileName: string; fileType: string }
  | { code: 'rateLimited'; retryAfterSeconds: number | null }

const API_ERROR_RULES = [
  [/^File "(.+)" exceeds the 25 MB per-file limit$/i, 'fileTooLarge'],
  [/Total upload size exceeds/i, 'totalTooLarge'],
  [/You can upload up to/i, 'tooManyFiles'],
  [/^File "(.+)" is empty$/i, 'emptyFile'],
  [/^Unsupported file type for "(.+?)"/i, 'unsupportedType'],
  [/Attach at least one file and enter a note/i, 'missingBoth'],
  [/Attach at least one file/i, 'missingFiles'],
  [/Enter a note, link, or request/i, 'missingNote']
] as const

function mapApiValidationMessage(message: string): ContributionError | null {
  const invalid = /^File "(.+)" does not match a valid ([A-Z]+) document$/i.exec(message)
  if (invalid) {
    return { code: 'invalidFormat', fileName: invalid[1] ?? '', fileType: invalid[2] ?? '' }
  }
  for (const [pattern, code] of API_ERROR_RULES) {
    const match = pattern.exec(message)
    if (match) {
      return { code, fileName: match[1] ?? '' }
    }
  }
  return null
}

export function formatContributionError(error: ContributionError, t: TranslateFn): string {
  if (error.code === 'rateLimited' && error.retryAfterSeconds !== null) {
    const seconds = error.retryAfterSeconds
    const useMinutes = seconds >= 60
    return t('contribute.errors.retryAfter', {
      delay: useMinutes ? Math.ceil(seconds / 60) : seconds,
      formatParams: { delay: { range: useMinutes ? 'minute' : 'second' } }
    })
  }
  return t(`contribute.errors.${error.code}`, {
    name: 'fileName' in error ? error.fileName : '',
    type: error.code === 'invalidFormat' ? error.fileType : '',
    maxFiles: SUBMISSION_MAX_FILES
  })
}

export function resolveSubmissionError(error: unknown): ContributionError {
  if (!(error instanceof SubmissionApiError)) {
    return { code: 'generic' }
  }
  if (error.status === 429) {
    return { code: 'rateLimited', retryAfterSeconds: error.retryAfterSeconds }
  }
  if (error.status === 400 || error.status === 413) {
    return (
      mapApiValidationMessage(error.message) ?? {
        code: error.status === 413 ? 'totalTooLarge' : 'generic'
      }
    )
  }
  return { code: 'generic' }
}

export function validateModeInput(
  mode: SubmissionMode,
  hasFiles: boolean,
  hasNote: boolean
): MissingInput | null {
  if (mode === 'files') {
    return hasFiles ? null : 'missingFiles'
  }
  if (mode === 'note') {
    return hasNote ? null : 'missingNote'
  }
  if (!hasFiles && !hasNote) {
    return 'missingBoth'
  }
  if (!hasFiles) {
    return 'missingFiles'
  }
  if (!hasNote) {
    return 'missingNote'
  }
  return null
}
