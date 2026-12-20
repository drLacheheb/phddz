import {
  COURSE_SHEET_CATEGORIES,
  type CourseSheetCategory,
  type CourseSheetFilePathSource,
  DOCUMENT_LANGUAGES,
  type DocumentLanguage,
  getCourseSheetFilePath,
  SEMESTER_CODES,
  type SemesterCode
} from 'contracts/client'

export interface PublicCourseFilters {
  query: string
  universityId: string
  materialId: string
  semester: '' | SemesterCode
  academicYear: string
  language: '' | DocumentLanguage
  requiredCategories: CourseSheetCategory[]
  page: number
}

export const EMPTY_COURSE_FILTERS: PublicCourseFilters = {
  query: '',
  universityId: '',
  materialId: '',
  semester: '',
  academicYear: '',
  language: '',
  requiredCategories: [],
  page: 1
}

export function buildCourseSearchParams(filters: PublicCourseFilters): URLSearchParams {
  const params = new URLSearchParams()
  const trimmedQuery = filters.query.trim()
  if (trimmedQuery) {
    params.set('query', trimmedQuery)
  }
  if (filters.universityId) {
    params.set('universityId', filters.universityId)
  }
  if (filters.materialId) {
    params.set('materialId', filters.materialId)
  }
  if (filters.semester) {
    params.set('semester', filters.semester)
  }
  if (filters.academicYear) {
    params.set('academicYear', filters.academicYear)
  }
  if (filters.language) {
    params.set('language', filters.language)
  }
  for (const category of filters.requiredCategories) {
    params.append('has', category)
  }
  if (filters.page > 1) {
    params.set('page', String(filters.page))
  }
  return params
}

export function hasActiveCourseFilters(filters: PublicCourseFilters): boolean {
  return Boolean(
    filters.query.trim() ||
    filters.universityId ||
    filters.materialId ||
    filters.semester ||
    filters.academicYear ||
    filters.language ||
    filters.requiredCategories.length > 0
  )
}

export function countActiveCourseDrawerFilters(filters: PublicCourseFilters): number {
  const scalarCount = [
    filters.universityId,
    filters.materialId,
    filters.semester,
    filters.academicYear,
    filters.language
  ].filter(Boolean).length
  return scalarCount + filters.requiredCategories.length
}

export function getCourseSheetFileUrl(sheet: CourseSheetFilePathSource, download = false): string {
  return getCourseSheetFilePath(sheet, download)
}

const MAX_COURSE_QUERY_PAGE_SIZE = 100
const VALID_CATEGORIES = new Set<string>(COURSE_SHEET_CATEGORIES)
const VALID_SEMESTERS = new Set<string>(SEMESTER_CODES)
const VALID_DOC_LANGUAGES = new Set<string>(DOCUMENT_LANGUAGES)

export interface PublicCoursesQueryInput {
  filters: PublicCourseFilters
  pageSize?: number
}

function normalizeCategories(values: readonly string[]): CourseSheetCategory[] {
  return Array.from(
    new Set(values.map((entry) => entry.trim()).filter((entry) => VALID_CATEGORIES.has(entry)))
  ) as CourseSheetCategory[]
}

/** Normalizes course archive filters and optional pageSize for stable query keys and RPC payloads. */
export function normalizeCoursesQueryInput(
  input: PublicCoursesQueryInput
): PublicCoursesQueryInput {
  const { filters, pageSize } = input
  const normalizedFilters: PublicCourseFilters = {
    query: filters.query.trim(),
    universityId: filters.universityId.trim(),
    materialId: filters.materialId.trim(),
    semester: VALID_SEMESTERS.has(filters.semester) ? filters.semester : '',
    academicYear: filters.academicYear.trim(),
    language: VALID_DOC_LANGUAGES.has(filters.language) ? filters.language : '',
    requiredCategories: normalizeCategories(filters.requiredCategories),
    page: Number.isInteger(filters.page) && filters.page >= 1 ? filters.page : 1
  }
  const hasValidPageSize =
    typeof pageSize === 'number' &&
    Number.isInteger(pageSize) &&
    pageSize >= 1 &&
    pageSize <= MAX_COURSE_QUERY_PAGE_SIZE
  return hasValidPageSize
    ? { filters: normalizedFilters, pageSize }
    : { filters: normalizedFilters }
}
