import { DomainError } from '../errors/DomainError'

const MAX_CATEGORY_NAME_LENGTH = 120

export function cleanCategoryName(rawName: string): string {
  const cleaned = rawName.trim().replace(/\s+/g, ' ')

  if (cleaned.length === 0) {
    throw new DomainError('VALIDATION', 'Name is required')
  }

  if (cleaned.length > MAX_CATEGORY_NAME_LENGTH) {
    throw new DomainError(
      'VALIDATION',
      `Name must be ${String(MAX_CATEGORY_NAME_LENGTH)} characters or fewer`
    )
  }

  return cleaned
}

export function normalizeCategoryKey(name: string): string {
  return cleanCategoryName(name).toLowerCase()
}
