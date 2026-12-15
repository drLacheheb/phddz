import { CATEGORY_MAX_ALIAS_LENGTH, CATEGORY_MAX_ALIASES } from 'contracts'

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

export function cleanCategoryAlias(rawAlias: string): string {
  const cleaned = rawAlias.trim().replace(/\s+/g, ' ')
  if (cleaned.length > CATEGORY_MAX_ALIAS_LENGTH) {
    throw new DomainError(
      'VALIDATION',
      `Alias must be ${String(CATEGORY_MAX_ALIAS_LENGTH)} characters or fewer`
    )
  }
  return cleaned
}

export function normalizeCategoryAliases(
  rawAliases: readonly string[] | undefined,
  canonicalName: string
): string[] {
  if (!rawAliases || rawAliases.length === 0) {
    return []
  }

  const canonicalKey = normalizeCategoryKey(canonicalName)
  const seen = new Set<string>([canonicalKey])
  const normalized: string[] = []

  for (const rawAlias of rawAliases) {
    const cleaned = cleanCategoryAlias(rawAlias)
    if (cleaned.length === 0) {
      continue
    }
    const key = cleaned.toLowerCase()
    if (seen.has(key)) {
      continue
    }
    seen.add(key)
    normalized.push(cleaned)
  }

  if (normalized.length > CATEGORY_MAX_ALIASES) {
    throw new DomainError(
      'VALIDATION',
      `You can add up to ${String(CATEGORY_MAX_ALIASES)} search aliases per category`
    )
  }

  return normalized
}
