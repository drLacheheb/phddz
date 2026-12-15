import { CATEGORY_MAX_ALIAS_LENGTH, CATEGORY_MAX_ALIASES } from 'contracts'

export interface MergeAliasesResult {
  next: string[]
  addedCount: number
  tooLong: boolean
  limitReached: boolean
}

export function parseAliasInput(raw: string): string[] {
  return raw
    .split(/[,،\n]+/)
    .map((part) => part.trim().replace(/\s+/g, ' '))
    .filter((part) => part.length > 0)
}

export function mergeUniqueAliases(
  current: readonly string[],
  incoming: readonly string[],
  canonicalName: string
): MergeAliasesResult {
  const canonicalKey = canonicalName.trim().replace(/\s+/g, ' ').toLowerCase()
  const seen = new Set<string>(
    current.map((item) => item.trim().replace(/\s+/g, ' ').toLowerCase())
  )
  if (canonicalKey.length > 0) {
    seen.add(canonicalKey)
  }

  const next = [...current]
  let addedCount = 0
  let tooLong = false
  let limitReached = false

  for (const rawTerm of incoming) {
    const cleaned = rawTerm.trim().replace(/\s+/g, ' ')
    if (cleaned.length === 0) {
      continue
    }
    if (cleaned.length > CATEGORY_MAX_ALIAS_LENGTH) {
      tooLong = true
      continue
    }
    const key = cleaned.toLowerCase()
    if (seen.has(key)) {
      continue
    }
    if (next.length >= CATEGORY_MAX_ALIASES) {
      limitReached = true
      break
    }
    seen.add(key)
    next.push(cleaned)
    addedCount += 1
  }

  return { next, addedCount, tooLong, limitReached }
}

export function areAliasListsEqual(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length) {
    return false
  }
  return left.every((value, index) => value === right[index])
}
