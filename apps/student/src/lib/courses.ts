import {
  COURSE_SHEET_CATEGORIES,
  type CourseSheetCategory,
  type CourseSheetFilePathSource,
  type DocumentLanguage,
  getCourseSheetFilePath,
  SEMESTER_CODES,
  type SemesterCode
} from 'contracts'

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

function parsePageParam(value: string | null): number {
  if (!value) {
    return 1
  }
  const parsed = Number(value.trim())
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1
}

function parseSemesterParam(value: string | null): '' | SemesterCode {
  if (!value) {
    return ''
  }
  const trimmed = value.trim()
  return (SEMESTER_CODES as readonly string[]).includes(trimmed) ? (trimmed as SemesterCode) : ''
}

function parseLanguageParam(value: string | null): '' | DocumentLanguage {
  return value === 'FR' || value === 'EN' ? value : ''
}

function isSheetCategory(value: string): value is CourseSheetCategory {
  return (COURSE_SHEET_CATEGORIES as readonly string[]).includes(value)
}

function parseRequiredCategoriesParam(params: URLSearchParams): CourseSheetCategory[] {
  const rawList = [...params.getAll('has'), ...params.getAll('hasCategory')]
    .flatMap((entry) => entry.split(','))
    .map((entry) => entry.trim().toLowerCase())

  if (params.get('hasCours') === 'true' || params.get('hasCours') === '1') {
    rawList.push('cours')
  }
  if (params.get('hasTd') === 'true' || params.get('hasTd') === '1') {
    rawList.push('td')
  }
  if (params.get('hasTp') === 'true' || params.get('hasTp') === '1') {
    rawList.push('tp')
  }

  return Array.from(new Set(rawList.filter(isSheetCategory)))
}

export function parseCourseFiltersFromSearchParams(params: URLSearchParams): PublicCourseFilters {
  return {
    query: params.get('query')?.trim() ?? '',
    universityId: params.get('universityId')?.trim() ?? '',
    materialId: params.get('materialId')?.trim() ?? '',
    semester: parseSemesterParam(params.get('semester')),
    academicYear: params.get('academicYear')?.trim() ?? '',
    language: parseLanguageParam(params.get('language')),
    requiredCategories: parseRequiredCategoriesParam(params),
    page: parsePageParam(params.get('page'))
  }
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
