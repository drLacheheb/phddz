import {
  COURSE_SHEET_CATEGORIES,
  COURSE_TRACKS,
  type CoursePackCountsDto,
  type CoursePackFilterInput,
  type CourseSheetCategory,
  type CourseTrack,
  type DocumentLanguage,
  SEMESTER_CODES,
  type SemesterCode
} from 'contracts'
import { and, eq, exists, type SQL, sql } from 'drizzle-orm'

import type {
  CoursePackListOptions,
  StoredCoursePackRecord,
  StoredCourseSheetRecord
} from '../../application/ports/ICoursePackRepository'
import { normalizeSearchText, tokenizeSearchQuery } from '../../domain/search/searchMatching'
import type { AppDatabase } from '../db'
import { coursePacks, courseSheets } from '../db/schema'

export interface JoinedCoursePackRow {
  id: string
  universityId: string
  universityName: string
  universityAliases: string[]
  materialId: string
  materialName: string
  materialAliases: string[]
  semester: string
  academicYear: string
  language: string
  track: string | null
  createdAt: Date
  updatedAt: Date
}

export interface RawCourseSheetRow {
  id: string
  coursePackId: string
  category: string
  title: string
  displayOrder: number
  storageKey: string
  fileSizeBytes: number
  createdAt: Date
  updatedAt: Date
}

export function createEmptyCounts(): CoursePackCountsDto {
  return { cours: 0, td: 0, tp: 0, total: 0 }
}

export function toSemesterCode(value: string): SemesterCode {
  return (SEMESTER_CODES as readonly string[]).includes(value) ? (value as SemesterCode) : 'S1'
}

export function toLanguage(value: string): DocumentLanguage {
  return value === 'EN' ? 'EN' : 'FR'
}

export function toCourseTrack(value: string | null): CourseTrack | null {
  if (!value) {
    return null
  }
  return (COURSE_TRACKS as readonly string[]).includes(value) ? (value as CourseTrack) : null
}

export function toSheetCategory(value: string): CourseSheetCategory {
  return (COURSE_SHEET_CATEGORIES as readonly string[]).includes(value)
    ? (value as CourseSheetCategory)
    : 'cours'
}

export function toStoredSheetRecord(row: RawCourseSheetRow): StoredCourseSheetRecord {
  return {
    id: row.id,
    coursePackId: row.coursePackId,
    category: toSheetCategory(row.category),
    title: row.title,
    displayOrder: row.displayOrder,
    storageKey: row.storageKey,
    fileSizeBytes: row.fileSizeBytes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}

export function computeCountsFromSheets(sheets: StoredCourseSheetRecord[]): CoursePackCountsDto {
  const counts = createEmptyCounts()
  for (const sheet of sheets) {
    counts[sheet.category] += 1
    counts.total += 1
  }
  return counts
}

export function toStoredPackRecord(
  row: JoinedCoursePackRow,
  counts: CoursePackCountsDto
): StoredCoursePackRecord {
  return {
    id: row.id,
    universityId: row.universityId,
    universityName: row.universityName,
    materialId: row.materialId,
    materialName: row.materialName,
    semester: toSemesterCode(row.semester),
    academicYear: row.academicYear,
    language: toLanguage(row.language),
    track: toCourseTrack(row.track),
    counts,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}

export function buildNonEmptyPackSql(database: AppDatabase): SQL {
  return exists(
    database
      .select({ one: sql`1` })
      .from(courseSheets)
      .where(eq(courseSheets.coursePackId, coursePacks.id))
  )
}

function collectRequiredSheetCategories(filters: CoursePackFilterInput): CourseSheetCategory[] {
  const categories = new Set<CourseSheetCategory>(filters.requiredCategories ?? [])
  if (filters.hasCategory) {
    categories.add(filters.hasCategory)
  }
  return Array.from(categories)
}

function buildExactCoursePackConditions(filters: CoursePackFilterInput): SQL[] {
  const conditions: SQL[] = []
  if (filters.universityId) {
    conditions.push(eq(coursePacks.universityId, filters.universityId))
  }
  if (filters.materialId) {
    conditions.push(eq(coursePacks.materialId, filters.materialId))
  }
  if (filters.semester) {
    conditions.push(eq(coursePacks.semester, filters.semester))
  }
  if (filters.academicYear) {
    conditions.push(eq(coursePacks.academicYear, filters.academicYear))
  }
  if (filters.language) {
    conditions.push(eq(coursePacks.language, filters.language))
  }
  if (filters.track) {
    conditions.push(eq(coursePacks.track, filters.track))
  }
  return conditions
}

export function buildCoursePackSqlConditions(
  database: AppDatabase,
  filters: CoursePackFilterInput,
  options?: CoursePackListOptions
): SQL[] {
  const conditions = buildExactCoursePackConditions(filters)
  if (options?.nonEmptyOnly) {
    conditions.push(buildNonEmptyPackSql(database))
  }
  for (const category of collectRequiredSheetCategories(filters)) {
    conditions.push(
      exists(
        database
          .select({ one: sql`1` })
          .from(courseSheets)
          .where(
            and(eq(courseSheets.coursePackId, coursePacks.id), eq(courseSheets.category, category))
          )
      )
    )
  }
  return conditions
}

function matchesRequiredCategories(
  record: StoredCoursePackRecord,
  filters: CoursePackFilterInput
): boolean {
  if (filters.hasCategory && record.counts[filters.hasCategory] === 0) {
    return false
  }
  const required = filters.requiredCategories ?? []
  return required.every((category) => record.counts[category] > 0)
}

export function matchesCoursePackFilter(
  record: StoredCoursePackRecord,
  filters: CoursePackFilterInput,
  extraSearchTerms: readonly string[] = []
): boolean {
  if (!matchesRequiredCategories(record, filters)) {
    return false
  }

  const terms = tokenizeSearchQuery(filters.query ?? '')
  if (terms.length === 0) {
    return true
  }

  const haystack = normalizeSearchText(
    [
      record.materialName,
      record.universityName,
      record.semester,
      record.academicYear,
      record.language,
      record.track ?? '',
      ...extraSearchTerms
    ].join(' ')
  )

  return terms.every((term) => haystack.includes(term))
}
