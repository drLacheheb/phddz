import { SUBMISSION_MAX_FILES, type SubmissionMode } from 'contracts/client'
import type { useTranslation } from 'react-i18next'

import type { ClientFileValidationError } from './contribute-validation'
import { SubmissionApiError } from './submissions-client'

type TranslateFn = ReturnType<typeof useTranslation>['t']

interface ApiErrorRule {
  pattern: RegExp
  format: (match: RegExpExecArray, t: TranslateFn) => string
}

const API_ERROR_RULES: readonly ApiErrorRule[] = [
  {
    pattern: /^File "(.+)" does not match a valid ([A-Z]+) document$/i,
    format: (match, t) =>
      t('contribute.errors.invalidFormat', { name: match[1] ?? '', type: match[2] ?? '' })
  },
  {
    pattern: /^File "(.+)" exceeds the 25 MB per-file limit$/i,
    format: (match, t) => t('contribute.errors.fileTooLarge', { name: match[1] ?? '' })
  },
  {
    pattern: /Total upload size exceeds/i,
    format: (_match, t) => t('contribute.errors.totalTooLarge')
  },
  {
    pattern: /You can upload up to/i,
    format: (_match, t) => t('contribute.errors.tooManyFiles', { maxFiles: SUBMISSION_MAX_FILES })
  },
  {
    pattern: /^File "(.+)" is empty$/i,
    format: (match, t) => t('contribute.errors.emptyFile', { name: match[1] ?? '' })
  },
  {
    pattern: /^Unsupported file type for "(.+?)"/i,
    format: (match, t) => t('contribute.errors.unsupportedType', { name: match[1] ?? '' })
  },
  {
    pattern: /Attach at least one file and enter a note/i,
    format: (_match, t) => t('contribute.errors.missingBoth')
  },
  {
    pattern: /Attach at least one file/i,
    format: (_match, t) => t('contribute.errors.missingFiles')
  },
  {
    pattern: /Enter a note, link, or request/i,
    format: (_match, t) => t('contribute.errors.missingNote')
  }
]

function mapApiValidationMessage(message: string, t: TranslateFn): string | null {
  for (const rule of API_ERROR_RULES) {
    const match = rule.pattern.exec(message)
    if (match) {
      return rule.format(match, t)
    }
  }
  return null
}

export function formatClientFileError(error: ClientFileValidationError, t: TranslateFn): string {
  switch (error.code) {
    case 'unsupportedType':
      return t('contribute.errors.unsupportedType', { name: error.fileName ?? '' })
    case 'emptyFile':
      return t('contribute.errors.emptyFile', { name: error.fileName ?? '' })
    case 'fileTooLarge':
      return t('contribute.errors.fileTooLarge', { name: error.fileName ?? '' })
    case 'tooManyFiles':
      return t('contribute.errors.tooManyFiles', { maxFiles: SUBMISSION_MAX_FILES })
    case 'totalTooLarge':
      return t('contribute.errors.totalTooLarge')
  }
}

export function resolveSubmissionErrorMessage(error: unknown, t: TranslateFn): string {
  if (!(error instanceof SubmissionApiError)) {
    return t('contribute.errors.generic')
  }
  if (error.status === 429) {
    return t('contribute.errors.rateLimited')
  }
  if (error.status === 400 || error.status === 413) {
    return mapApiValidationMessage(error.message, t) ?? t('contribute.errors.generic')
  }
  return t('contribute.errors.generic')
}

export function validateModeInput(
  mode: SubmissionMode,
  hasFiles: boolean,
  hasNote: boolean
): 'missingFiles' | 'missingNote' | 'missingBoth' | null {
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
