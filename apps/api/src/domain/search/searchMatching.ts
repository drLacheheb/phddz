const MAX_QUERY_TERMS = 10

export interface SearchMatchCandidate {
  fields: string[]
  timestamp: Date
}

interface SearchScore {
  matchedCount: number
  isFullMatch: boolean
  exactBonus: number
  timestampMs: number
}

export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replaceAll(/\s+/g, ' ')
}

export function tokenizeSearchQuery(query: string): string[] {
  const normalized = normalizeSearchText(query)
  if (!normalized) {
    return []
  }
  const unique = Array.from(new Set(normalized.split(' ').filter((term) => term.length > 0)))
  return unique.slice(0, MAX_QUERY_TERMS)
}

function scoreTermAgainstFields(normalizedFields: string[], term: string): number {
  let best = 0
  for (const field of normalizedFields) {
    if (field === term) {
      return 3
    }
    const words = field.split(' ')
    if (words.some((word) => word === term || word.startsWith(term))) {
      best = Math.max(best, 2)
    } else if (field.includes(term)) {
      best = Math.max(best, 1)
    }
  }
  return best
}

function scoreSearchCandidate(fields: string[], terms: string[], timestamp: Date): SearchScore {
  const normalizedFields = fields.map(normalizeSearchText).filter((field) => field.length > 0)
  let matchedCount = 0
  let exactBonus = 0

  for (const term of terms) {
    const score = scoreTermAgainstFields(normalizedFields, term)
    if (score > 0) {
      matchedCount += 1
      exactBonus += score
    }
  }

  return {
    matchedCount,
    isFullMatch: terms.length > 0 && matchedCount === terms.length,
    exactBonus,
    timestampMs: timestamp.getTime()
  }
}

function compareScores(left: SearchScore, right: SearchScore): number {
  if (left.isFullMatch !== right.isFullMatch) {
    return left.isFullMatch ? -1 : 1
  }
  if (left.matchedCount !== right.matchedCount) {
    return right.matchedCount - left.matchedCount
  }
  if (left.exactBonus !== right.exactBonus) {
    return right.exactBonus - left.exactBonus
  }
  return right.timestampMs - left.timestampMs
}

export function rankSearchMatches<T>(
  items: T[],
  terms: string[],
  extractCandidate: (item: T) => SearchMatchCandidate
): T[] {
  if (terms.length === 0) {
    return []
  }

  return items
    .flatMap((item) => {
      const candidate = extractCandidate(item)
      const score = scoreSearchCandidate(candidate.fields, terms, candidate.timestamp)
      return score.matchedCount > 0 ? [{ item, score }] : []
    })
    .sort((left, right) => compareScores(left.score, right.score))
    .map((entry) => entry.item)
}
