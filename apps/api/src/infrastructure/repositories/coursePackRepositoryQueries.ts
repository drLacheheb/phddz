import {
  buildPaginationMeta,
  COURSE_SHEET_CATEGORIES,
  type CoursePackCountsDto,
  type CoursePackFilterInput,
  type CourseSheetCategory,
  type PaginatedSlice,
  paginateItems,
  type PublicCoursePackFacetsDto,
  SEMESTER_CODES,
  type SemesterCode
} from 'contracts'
import { and, asc, count, countDistinct, desc, eq, inArray } from 'drizzle-orm'

import type {
  CoursePackAdminSummary,
  CoursePackListOptions,
  StoredCoursePackRecord,
  StoredCourseSheetRecord
} from '../../application/ports/ICoursePackRepository'
import type { AppDatabase } from '../db'
import { coursePacks, courseSheets, materials, universities } from '../db/schema'
import {
  buildCoursePackSqlConditions,
  buildNonEmptyPackSql,
  createEmptyCounts,
  matchesCoursePackFilter,
  toLanguage,
  toSemesterCode,
  toSheetCategory,
  toStoredPackRecord,
  toStoredSheetRecord
} from './coursePackRepositoryHelpers'

function semesterOrder(code: SemesterCode): number {
  return SEMESTER_CODES.indexOf(code)
}

function categoryOrder(category: CourseSheetCategory): number {
  return COURSE_SHEET_CATEGORIES.indexOf(category)
}

export function basePackQuery(database: AppDatabase) {
  return database
    .select({
      id: coursePacks.id,
      universityId: coursePacks.universityId,
      universityName: universities.name,
      universityAliases: universities.aliases,
      materialId: coursePacks.materialId,
      materialName: materials.name,
      materialAliases: materials.aliases,
      semester: coursePacks.semester,
      academicYear: coursePacks.academicYear,
      language: coursePacks.language,
      track: coursePacks.track,
      createdAt: coursePacks.createdAt,
      updatedAt: coursePacks.updatedAt
    })
    .from(coursePacks)
    .innerJoin(universities, eq(coursePacks.universityId, universities.id))
    .innerJoin(materials, eq(coursePacks.materialId, materials.id))
}

export async function loadCountsMap(
  database: AppDatabase,
  packIds: string[]
): Promise<Map<string, CoursePackCountsDto>> {
  const result = new Map<string, CoursePackCountsDto>()
  if (packIds.length === 0) {
    return result
  }

  const rows = await database
    .select({
      coursePackId: courseSheets.coursePackId,
      category: courseSheets.category,
      total: count()
    })
    .from(courseSheets)
    .where(inArray(courseSheets.coursePackId, packIds))
    .groupBy(courseSheets.coursePackId, courseSheets.category)

  for (const row of rows) {
    const entry = result.get(row.coursePackId) ?? createEmptyCounts()
    const category = toSheetCategory(row.category)
    entry[category] += row.total
    entry.total += row.total
    result.set(row.coursePackId, entry)
  }

  return result
}

export async function loadPackSheets(
  database: AppDatabase,
  coursePackId: string
): Promise<StoredCourseSheetRecord[]> {
  const rows = await database
    .select()
    .from(courseSheets)
    .where(eq(courseSheets.coursePackId, coursePackId))
    .orderBy(
      asc(courseSheets.category),
      asc(courseSheets.displayOrder),
      asc(courseSheets.createdAt)
    )

  return rows.map(toStoredSheetRecord)
}

export async function queryCoursePackList(
  database: AppDatabase,
  filters: CoursePackFilterInput,
  options?: CoursePackListOptions
): Promise<StoredCoursePackRecord[]> {
  const conditions = buildCoursePackSqlConditions(database, filters, options)
  const query = basePackQuery(database)
  const rows =
    conditions.length > 0
      ? await query
          .where(and(...conditions))
          .orderBy(desc(coursePacks.academicYear), desc(coursePacks.createdAt))
      : await query.orderBy(desc(coursePacks.academicYear), desc(coursePacks.createdAt))

  const countsMap = await loadCountsMap(
    database,
    rows.map((row) => row.id)
  )
  return rows
    .map((row) => ({
      row,
      record: toStoredPackRecord(row, countsMap.get(row.id) ?? createEmptyCounts())
    }))
    .filter(({ row, record }) =>
      matchesCoursePackFilter(record, filters, [...row.universityAliases, ...row.materialAliases])
    )
    .map(({ record }) => record)
}

async function fetchCoursePackPageRows(
  database: AppDatabase,
  whereClause: ReturnType<typeof and> | undefined,
  pageRange: { limit: number; offset: number }
) {
  const query = basePackQuery(database)
  const scoped = whereClause ? query.where(whereClause) : query
  return scoped
    .orderBy(desc(coursePacks.academicYear), desc(coursePacks.createdAt))
    .limit(pageRange.limit)
    .offset(pageRange.offset)
}

export async function queryCoursePackPage(
  database: AppDatabase,
  filters: CoursePackFilterInput,
  options?: CoursePackListOptions
): Promise<PaginatedSlice<StoredCoursePackRecord>> {
  if (filters.query?.trim()) {
    const matched = await queryCoursePackList(database, filters, options)
    return paginateItems(matched, { page: filters.page, pageSize: filters.pageSize })
  }

  const conditions = buildCoursePackSqlConditions(database, filters, options)
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined
  const countQuery = database.select({ total: count() }).from(coursePacks)
  const countRows = whereClause ? await countQuery.where(whereClause) : await countQuery
  const totalItems = countRows[0]?.total ?? 0
  const pagination = buildPaginationMeta(totalItems, {
    page: filters.page,
    pageSize: filters.pageSize
  })
  if (totalItems === 0) {
    return { items: [], pagination }
  }

  const rows = await fetchCoursePackPageRows(database, whereClause, {
    limit: pagination.pageSize,
    offset: (pagination.page - 1) * pagination.pageSize
  })
  const countsMap = await loadCountsMap(
    database,
    rows.map((row) => row.id)
  )
  return {
    items: rows.map((row) => toStoredPackRecord(row, countsMap.get(row.id) ?? createEmptyCounts())),
    pagination
  }
}

export async function queryCoursePackAdminSummary(
  database: AppDatabase
): Promise<CoursePackAdminSummary> {
  const [totalRows, yearRows] = await Promise.all([
    database.select({ total: count() }).from(coursePacks),
    database
      .selectDistinct({ academicYear: coursePacks.academicYear })
      .from(coursePacks)
      .orderBy(desc(coursePacks.academicYear))
  ])

  return {
    totalCount: totalRows[0]?.total ?? 0,
    availableAcademicYears: yearRows.map((row) => row.academicYear)
  }
}

async function queryCourseCategoryFacets(database: AppDatabase) {
  const nonEmptyCondition = buildNonEmptyPackSql(database)
  const [universityRows, materialRows, categoryRows] = await Promise.all([
    database
      .select({ id: universities.id, name: universities.name, count: count() })
      .from(coursePacks)
      .innerJoin(universities, eq(coursePacks.universityId, universities.id))
      .where(nonEmptyCondition)
      .groupBy(universities.id, universities.name)
      .orderBy(asc(universities.name)),
    database
      .select({ id: materials.id, name: materials.name, count: count() })
      .from(coursePacks)
      .innerJoin(materials, eq(coursePacks.materialId, materials.id))
      .where(nonEmptyCondition)
      .groupBy(materials.id, materials.name)
      .orderBy(asc(materials.name)),
    database
      .select({
        category: courseSheets.category,
        count: countDistinct(courseSheets.coursePackId)
      })
      .from(courseSheets)
      .groupBy(courseSheets.category)
  ])

  return {
    universities: universityRows,
    materials: materialRows,
    categories: categoryRows
      .map((row) => ({ category: toSheetCategory(row.category), count: row.count }))
      .sort((left, right) => categoryOrder(left.category) - categoryOrder(right.category))
  }
}

async function queryCourseAttributeFacets(database: AppDatabase) {
  const nonEmptyCondition = buildNonEmptyPackSql(database)
  const [totalRows, academicYears, semesterRows, languageRows] = await Promise.all([
    database.select({ total: count() }).from(coursePacks).where(nonEmptyCondition),
    database
      .select({ academicYear: coursePacks.academicYear, count: count() })
      .from(coursePacks)
      .where(nonEmptyCondition)
      .groupBy(coursePacks.academicYear)
      .orderBy(desc(coursePacks.academicYear)),
    database
      .select({ semester: coursePacks.semester, count: count() })
      .from(coursePacks)
      .where(nonEmptyCondition)
      .groupBy(coursePacks.semester),
    database
      .select({ language: coursePacks.language, count: count() })
      .from(coursePacks)
      .where(nonEmptyCondition)
      .groupBy(coursePacks.language)
      .orderBy(asc(coursePacks.language))
  ])

  return {
    totalPacks: totalRows[0]?.total ?? 0,
    academicYears,
    semesters: semesterRows
      .map((row) => ({ semester: toSemesterCode(row.semester), count: row.count }))
      .sort((left, right) => semesterOrder(left.semester) - semesterOrder(right.semester)),
    languages: languageRows.map((row) => ({ language: toLanguage(row.language), count: row.count }))
  }
}

export async function queryCoursePackPublicFacets(
  database: AppDatabase
): Promise<PublicCoursePackFacetsDto> {
  const [categories, attributes] = await Promise.all([
    queryCourseCategoryFacets(database),
    queryCourseAttributeFacets(database)
  ])
  return { ...attributes, ...categories }
}
