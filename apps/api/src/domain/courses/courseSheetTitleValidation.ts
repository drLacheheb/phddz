import { DomainError } from '../errors/DomainError'

const MAX_SHEET_TITLE_LENGTH = 160

export function normalizeCourseSheetTitle(raw: string): string {
  const normalized = raw.trim().replace(/\s+/g, ' ')
  if (normalized.length === 0) {
    throw new DomainError('VALIDATION', 'Sheet title is required')
  }
  if (normalized.length > MAX_SHEET_TITLE_LENGTH) {
    throw new DomainError(
      'VALIDATION',
      `Sheet title must be ${String(MAX_SHEET_TITLE_LENGTH)} characters or fewer`
    )
  }
  return normalized
}

export function deriveDefaultSheetTitle(fileName: string): string {
  const withoutExtension = fileName.trim().replace(/\.pdf$/i, '')
  const cleaned = withoutExtension
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_SHEET_TITLE_LENGTH)

  return cleaned.length > 0 ? cleaned : 'Untitled Sheet'
}
