import type { SearchSchemaInput } from '@tanstack/react-router'
import {
  COURSE_SHEET_CATEGORIES,
  type CourseSheetCategory,
  DOCUMENT_LANGUAGES,
  type DocumentLanguage,
  MATERIAL_DIRECTORY_SCOPES,
  type MaterialDirectoryScope,
  SEMESTER_CODES,
  type SemesterCode,
  SUBMISSION_MODES,
  type SubmissionMode
} from 'contracts/client'

import type { PublicCourseFilters } from '@/modules/courses/lib/courses'
import type { PublicArchiveFilters } from '@/modules/exams/lib/exams'
import type { PublicMaterialFilters } from '@/modules/materials/lib/materials'

export { parseSearchParams, stringifySearchParams, stripDefaultSearchValues } from './search-codec'

function toOptionalTrimmedString(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined
  }
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

function toTrimmedString(value: unknown): string {
  return toOptionalTrimmedString(value) ?? ''
}

function toArchivePage(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(toOptionalTrimmedString(value))
  if (!Number.isInteger(parsed) || parsed <= 1) {
    return 1
  }
  return parsed
}

function toOptionalEnum<T extends string>(value: unknown, allowed: ReadonlySet<T>): T | undefined {
  const trimmed = toOptionalTrimmedString(value)
  return trimmed && allowed.has(trimmed as T) ? (trimmed as T) : undefined
}

function toEnumOrEmpty<T extends string>(value: unknown, allowed: ReadonlySet<T>): '' | T {
  return toOptionalEnum(value, allowed) ?? ''
}

function parseJsonArrayToken(trimmed: string): string[] | null {
  if (!trimmed.startsWith('[')) {
    return null
  }
  try {
    const parsed: unknown = JSON.parse(trimmed)
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : null
  } catch {
    return null
  }
}

function splitSearchTokens(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap(splitSearchTokens)
  }
  const trimmed = toOptionalTrimmedString(value)
  if (!trimmed) {
    return []
  }
  const parts = parseJsonArrayToken(trimmed) ?? trimmed.split(',')
  return parts.map((item) => item.trim()).filter((item) => item.length > 0)
}

function dedupeTokens(values: readonly unknown[]): string[] {
  return Array.from(new Set(values.flatMap(splitSearchTokens)))
}

function readLegacyFlagCategories(search: Record<string, unknown>): string[] {
  const flags: [string, CourseSheetCategory][] = [
    ['hasCours', 'cours'],
    ['hasTd', 'td'],
    ['hasTp', 'tp']
  ]
  const extra: string[] = []
  for (const [key, category] of flags) {
    const raw = search[key]
    if (raw === 'true' || raw === '1' || raw === 1 || raw === true) {
      extra.push(category)
    }
  }
  return extra
}

const VALID_DOC_LANGUAGES = new Set<DocumentLanguage>(DOCUMENT_LANGUAGES)
const VALID_EXAM_COEFFS = new Set<'1' | '3'>(['1', '3'])
const VALID_SEMESTER_CODES = new Set<SemesterCode>(SEMESTER_CODES)
const VALID_SHEET_CATEGORIES = new Set<CourseSheetCategory>(COURSE_SHEET_CATEGORIES)
const VALID_MATERIAL_SCOPES = new Set<MaterialDirectoryScope>(MATERIAL_DIRECTORY_SCOPES)
const VALID_SUBMISSION_MODES = new Set<SubmissionMode>(SUBMISSION_MODES)

export interface HomeRouteSearch {
  q: string
}

export type HomeSearchInput = Partial<HomeRouteSearch> & SearchSchemaInput

export const DEFAULT_HOME_SEARCH: HomeRouteSearch = {
  q: ''
}

export function parseHomeSearch(search: HomeSearchInput): HomeRouteSearch {
  const raw = search as Record<string, unknown>
  return {
    q: toTrimmedString(raw.q ?? raw.query)
  }
}

export interface ExamsRouteSearch {
  query: string
  universityId: string
  specialtyId: string
  year: string
  coeff: '' | '1' | '3'
  language: '' | DocumentLanguage
  materialId: string[]
  page: number
}

export type ExamsSearchInput = Partial<ExamsRouteSearch> & SearchSchemaInput

export const DEFAULT_EXAMS_SEARCH: ExamsRouteSearch = {
  query: '',
  universityId: '',
  specialtyId: '',
  year: '',
  coeff: '',
  language: '',
  materialId: [],
  page: 1
}

export function parseExamsSearch(search: ExamsSearchInput): ExamsRouteSearch {
  const raw = search as Record<string, unknown>
  return {
    query: toTrimmedString(raw.query),
    universityId: toTrimmedString(raw.universityId),
    specialtyId: toTrimmedString(raw.specialtyId),
    year: toTrimmedString(raw.year),
    coeff: toEnumOrEmpty(raw.coeff, VALID_EXAM_COEFFS),
    language: toEnumOrEmpty(raw.language, VALID_DOC_LANGUAGES),
    materialId: dedupeTokens([raw.materialId, raw.materialIds]),
    page: toArchivePage(raw.page)
  }
}

export function examsSearchToFilters(search: ExamsRouteSearch): PublicArchiveFilters {
  return {
    query: search.query,
    universityId: search.universityId,
    specialtyId: search.specialtyId,
    year: search.year,
    coeff: search.coeff,
    language: search.language,
    materialIds: search.materialId,
    page: search.page
  }
}

export function filtersToExamsSearch(filters: PublicArchiveFilters): ExamsRouteSearch {
  return {
    query: filters.query.trim(),
    universityId: filters.universityId,
    specialtyId: filters.specialtyId,
    year: filters.year,
    coeff: filters.coeff,
    language: filters.language,
    materialId: filters.materialIds,
    page: filters.page
  }
}

export interface CoursesRouteSearch {
  query: string
  universityId: string
  materialId: string
  semester: '' | SemesterCode
  academicYear: string
  language: '' | DocumentLanguage
  has: CourseSheetCategory[]
  page: number
}

export type CoursesSearchInput = Partial<CoursesRouteSearch> & SearchSchemaInput

export const DEFAULT_COURSES_SEARCH: CoursesRouteSearch = {
  query: '',
  universityId: '',
  materialId: '',
  semester: '',
  academicYear: '',
  language: '',
  has: [],
  page: 1
}

export function parseCoursesSearch(search: CoursesSearchInput): CoursesRouteSearch {
  const raw = search as Record<string, unknown>
  const tokens = dedupeTokens([raw.has, raw.hasCategory, readLegacyFlagCategories(raw)]).map(
    (entry) => entry.toLowerCase()
  )
  const has = tokens.filter((entry): entry is CourseSheetCategory =>
    VALID_SHEET_CATEGORIES.has(entry as CourseSheetCategory)
  )

  return {
    query: toTrimmedString(raw.query),
    universityId: toTrimmedString(raw.universityId),
    materialId: toTrimmedString(raw.materialId),
    semester: toEnumOrEmpty(raw.semester, VALID_SEMESTER_CODES),
    academicYear: toTrimmedString(raw.academicYear),
    language: toEnumOrEmpty(raw.language, VALID_DOC_LANGUAGES),
    has,
    page: toArchivePage(raw.page)
  }
}

export function coursesSearchToFilters(search: CoursesRouteSearch): PublicCourseFilters {
  return {
    query: search.query,
    universityId: search.universityId,
    materialId: search.materialId,
    semester: search.semester,
    academicYear: search.academicYear,
    language: search.language,
    requiredCategories: search.has,
    page: search.page
  }
}

export function filtersToCoursesSearch(filters: PublicCourseFilters): CoursesRouteSearch {
  return {
    query: filters.query.trim(),
    universityId: filters.universityId,
    materialId: filters.materialId,
    semester: filters.semester,
    academicYear: filters.academicYear,
    language: filters.language,
    has: filters.requiredCategories,
    page: filters.page
  }
}

export type MaterialsRouteSearch = PublicMaterialFilters
export type MaterialsSearchInput = Partial<MaterialsRouteSearch> & SearchSchemaInput

export const DEFAULT_MATERIALS_SEARCH: MaterialsRouteSearch = {
  query: '',
  only: '',
  page: 1
}

export function parseMaterialsSearch(search: MaterialsSearchInput): MaterialsRouteSearch {
  const raw = search as Record<string, unknown>
  return {
    query: toTrimmedString(raw.query),
    only: toEnumOrEmpty(raw.only, VALID_MATERIAL_SCOPES),
    page: toArchivePage(raw.page)
  }
}

export interface CourseDetailRouteSearch {
  sheet: string
}

export type CourseDetailSearchInput = Partial<CourseDetailRouteSearch> & SearchSchemaInput

export const DEFAULT_COURSE_DETAIL_SEARCH: CourseDetailRouteSearch = { sheet: '' }

export function parseCourseDetailSearch(search: CourseDetailSearchInput): CourseDetailRouteSearch {
  const raw = search as Record<string, unknown>
  return { sheet: toTrimmedString(raw.sheet) }
}

export interface ContributeRouteSearch {
  mode: '' | SubmissionMode
}

export type ContributeSearchInput = Partial<ContributeRouteSearch> & SearchSchemaInput

export const DEFAULT_CONTRIBUTE_SEARCH: ContributeRouteSearch = { mode: '' }

export function parseContributeSearch(search: ContributeSearchInput): ContributeRouteSearch {
  const raw = search as Record<string, unknown>
  return { mode: toEnumOrEmpty(raw.mode, VALID_SUBMISSION_MODES) }
}
