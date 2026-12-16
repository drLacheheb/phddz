const SYMBOL_WORDS: readonly (readonly [RegExp, string])[] = [
  [/\+/g, ' plus '],
  [/#/g, ' sharp '],
  [/&/g, ' and ']
]

const MAX_NAME_SLUG_LENGTH = 48
const LEGACY_UUID_SUFFIX_PATTERN =
  /(?:^|-)([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
const SHORT_ID_SUFFIX_PATTERN = /(?:^|-)([a-z0-9]{10})$/i

export const PUBLIC_SHORT_ID_LENGTH = 10
export const PUBLIC_SHORT_ID_ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz'

/**
 * Builds a deterministic, URL-safe lowercase ASCII slug from arbitrary text.
 */
export function toUrlSlug(value: string): string {
  const expanded = SYMBOL_WORDS.reduce(
    (text, [pattern, word]) => text.replaceAll(pattern, word),
    value
  )
  return expanded
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+/g, '')
    .replaceAll(/-+$/g, '')
}

function shortenUniversityLabel(name: string): string {
  const clean = name.replace(/\s+/g, ' ').trim()
  const primary = clean.split(/\s+[—–-]\s+/u)[0]?.trim()
  return primary && primary.length >= 3 ? primary : clean
}

function clampSlugPrefix(slug: string, maxLength = MAX_NAME_SLUG_LENGTH): string {
  if (slug.length <= maxLength) {
    return slug
  }
  const sliced = slug.slice(0, maxLength)
  const lastHyphen = sliced.lastIndexOf('-')
  const trimmed = lastHyphen >= Math.floor(maxLength * 0.5) ? sliced.slice(0, lastHyphen) : sliced
  return trimmed.replaceAll(/-+$/g, '')
}

function combineSlugParts(
  nameParts: readonly string[],
  metaParts: readonly string[],
  id: string
): string {
  const nameSlug = clampSlugPrefix(nameParts.filter((part) => part.length > 0).join('-'))
  const allParts = [nameSlug, ...metaParts].filter((part) => part.length > 0)
  return allParts.length > 0 ? `${allParts.join('-')}-${id}` : id
}

export interface ExamSlugSource {
  id: string
  universityName: string
  specialtyName: string
  year: number
  coeff: number
}

export function getExamSlug(exam: ExamSlugSource): string {
  return combineSlugParts(
    [toUrlSlug(shortenUniversityLabel(exam.universityName)), toUrlSlug(exam.specialtyName)],
    [String(exam.year), `coeff-${String(exam.coeff)}`],
    exam.id
  )
}

export function getExamDetailPath(exam: ExamSlugSource): string {
  return `/exams/${encodeURIComponent(getExamSlug(exam))}`
}

export interface CoursePackSlugSource {
  id: string
  universityName: string
  materialName: string
  semester: string
  academicYear: string
}

export function getCoursePackSlug(pack: CoursePackSlugSource): string {
  return combineSlugParts(
    [toUrlSlug(shortenUniversityLabel(pack.universityName)), toUrlSlug(pack.materialName)],
    [toUrlSlug(pack.semester), toUrlSlug(pack.academicYear)],
    pack.id
  )
}

export function getCoursePackDetailPath(pack: CoursePackSlugSource, sheetId?: string): string {
  const basePath = `/courses/${encodeURIComponent(getCoursePackSlug(pack))}`
  if (sheetId && sheetId.trim().length > 0) {
    return `${basePath}?sheet=${encodeURIComponent(sheetId)}`
  }
  return basePath
}

export interface ExamFilePathSource {
  id: string
  downloadFilename: string
}

export function getExamFilePath(exam: ExamFilePathSource, download = false): string {
  const basePath = `/files/exams/${encodeURIComponent(exam.id)}/${encodeURIComponent(exam.downloadFilename)}`
  return download ? `${basePath}?download=1` : basePath
}

export interface CourseSheetFilePathSource {
  coursePackId: string
  id: string
  downloadFilename: string
}

export function getCourseSheetFilePath(sheet: CourseSheetFilePathSource, download = false): string {
  const basePath = `/files/courses/${encodeURIComponent(sheet.coursePackId)}/${encodeURIComponent(sheet.id)}/${encodeURIComponent(sheet.downloadFilename)}`
  return download ? `${basePath}?download=1` : basePath
}

/**
 * Extracts the immutable exam or course pack ID from a hybrid slug URL param.
 * Supports both new 10-char short IDs and legacy 36-char UUIDs, with or without a slug prefix.
 */
export function extractPublicResourceId(slugParam: string): string {
  const trimmed = slugParam.trim()
  if (!trimmed) {
    return ''
  }

  const uuidMatch = LEGACY_UUID_SUFFIX_PATTERN.exec(trimmed)
  if (uuidMatch?.[1]) {
    return uuidMatch[1]
  }

  const shortIdMatch = SHORT_ID_SUFFIX_PATTERN.exec(trimmed)
  if (shortIdMatch?.[1]) {
    return shortIdMatch[1].toLowerCase()
  }

  return trimmed
}
