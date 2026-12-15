import type { CoursePackCountsDto, CoursePackFilterInput } from 'contracts'
import { and, asc, count, desc, eq, inArray } from 'drizzle-orm'

import type {
  CreateCoursePackRecordInput,
  CreateCourseSheetRecordInput,
  ICoursePackRepository,
  ReorderCourseSheetsRecordInput,
  StoredCoursePackDetailRecord,
  StoredCoursePackRecord,
  StoredCourseSheetRecord,
  UpdateCoursePackRecordInput,
  UpdateCourseSheetRecordInput
} from '../../application/ports/ICoursePackRepository'
import type { AppDatabase } from '../db'
import { coursePacks, courseSheets, materials, universities } from '../db/schema'
import {
  buildCoursePackSqlConditions,
  computeCountsFromSheets,
  createEmptyCounts,
  matchesCoursePackFilter,
  toSheetCategory,
  toStoredPackRecord,
  toStoredSheetRecord
} from './coursePackRepositoryHelpers'

function basePackQuery(database: AppDatabase) {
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

async function loadCountsMap(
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

async function loadPackSheets(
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

export class DrizzleCoursePackRepository implements ICoursePackRepository {
  private readonly database: AppDatabase

  constructor(database: AppDatabase) {
    this.database = database
  }

  async list(filters: CoursePackFilterInput): Promise<StoredCoursePackRecord[]> {
    const conditions = buildCoursePackSqlConditions(filters)
    const query = basePackQuery(this.database)
    const rows =
      conditions.length > 0
        ? await query
            .where(and(...conditions))
            .orderBy(desc(coursePacks.academicYear), desc(coursePacks.createdAt))
        : await query.orderBy(desc(coursePacks.academicYear), desc(coursePacks.createdAt))

    const countsMap = await loadCountsMap(
      this.database,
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

  async findById(id: string): Promise<StoredCoursePackDetailRecord | null> {
    const rows = await basePackQuery(this.database).where(eq(coursePacks.id, id)).limit(1)
    const row = rows[0]
    if (!row) {
      return null
    }

    const sheets = await loadPackSheets(this.database, row.id)
    return {
      ...toStoredPackRecord(row, computeCountsFromSheets(sheets)),
      sheets
    }
  }

  async create(input: CreateCoursePackRecordInput): Promise<StoredCoursePackDetailRecord> {
    await this.database.insert(coursePacks).values({
      id: input.id,
      universityId: input.universityId,
      materialId: input.materialId,
      semester: input.semester,
      academicYear: input.academicYear,
      language: input.language,
      track: input.track,
      createdAt: input.now,
      updatedAt: input.now
    })

    const created = await this.findById(input.id)
    if (!created) {
      throw new Error(`Failed to reload created course pack: ${input.id}`)
    }
    return created
  }

  async update(input: UpdateCoursePackRecordInput): Promise<StoredCoursePackDetailRecord | null> {
    await this.database
      .update(coursePacks)
      .set({
        universityId: input.universityId,
        materialId: input.materialId,
        semester: input.semester,
        academicYear: input.academicYear,
        language: input.language,
        track: input.track,
        updatedAt: input.now
      })
      .where(eq(coursePacks.id, input.id))

    return this.findById(input.id)
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.database
      .select({ id: coursePacks.id })
      .from(coursePacks)
      .where(eq(coursePacks.id, id))
      .limit(1)

    if (existing.length === 0) {
      return false
    }

    await this.database.delete(coursePacks).where(eq(coursePacks.id, id))
    return true
  }

  async addSheets(
    coursePackId: string,
    sheets: CreateCourseSheetRecordInput[]
  ): Promise<StoredCourseSheetRecord[]> {
    const now = sheets[0]?.now ?? new Date()
    await this.database.transaction(async (tx) => {
      await tx.insert(courseSheets).values(
        sheets.map((sheet) => ({
          id: sheet.id,
          coursePackId: sheet.coursePackId,
          category: sheet.category,
          title: sheet.title,
          displayOrder: sheet.displayOrder,
          storageKey: sheet.storageKey,
          fileSizeBytes: sheet.fileSizeBytes,
          createdAt: sheet.now,
          updatedAt: sheet.now
        }))
      )
      await tx.update(coursePacks).set({ updatedAt: now }).where(eq(coursePacks.id, coursePackId))
    })

    const insertedIds = sheets.map((sheet) => sheet.id)
    const rows = await this.database
      .select()
      .from(courseSheets)
      .where(inArray(courseSheets.id, insertedIds))
      .orderBy(asc(courseSheets.displayOrder))

    return rows.map(toStoredSheetRecord)
  }

  async updateSheet(input: UpdateCourseSheetRecordInput): Promise<StoredCourseSheetRecord | null> {
    await this.database.transaction(async (tx) => {
      await tx
        .update(courseSheets)
        .set({
          title: input.title,
          storageKey: input.storageKey,
          fileSizeBytes: input.fileSizeBytes,
          updatedAt: input.now
        })
        .where(
          and(eq(courseSheets.id, input.id), eq(courseSheets.coursePackId, input.coursePackId))
        )

      await tx
        .update(coursePacks)
        .set({ updatedAt: input.now })
        .where(eq(coursePacks.id, input.coursePackId))
    })

    const rows = await this.database
      .select()
      .from(courseSheets)
      .where(and(eq(courseSheets.id, input.id), eq(courseSheets.coursePackId, input.coursePackId)))
      .limit(1)

    return rows[0] ? toStoredSheetRecord(rows[0]) : null
  }

  async reorderSheets(input: ReorderCourseSheetsRecordInput): Promise<StoredCourseSheetRecord[]> {
    await this.database.transaction(async (tx) => {
      for (const [index, sheetId] of input.sheetIds.entries()) {
        await tx
          .update(courseSheets)
          .set({ displayOrder: index, updatedAt: input.now })
          .where(
            and(
              eq(courseSheets.id, sheetId),
              eq(courseSheets.coursePackId, input.coursePackId),
              eq(courseSheets.category, input.category)
            )
          )
      }

      await tx
        .update(coursePacks)
        .set({ updatedAt: input.now })
        .where(eq(coursePacks.id, input.coursePackId))
    })

    const rows = await this.database
      .select()
      .from(courseSheets)
      .where(
        and(
          eq(courseSheets.coursePackId, input.coursePackId),
          eq(courseSheets.category, input.category)
        )
      )
      .orderBy(asc(courseSheets.displayOrder))

    return rows.map(toStoredSheetRecord)
  }

  async deleteSheet(coursePackId: string, sheetId: string): Promise<boolean> {
    const existing = await this.database
      .select({ id: courseSheets.id, category: courseSheets.category })
      .from(courseSheets)
      .where(and(eq(courseSheets.id, sheetId), eq(courseSheets.coursePackId, coursePackId)))
      .limit(1)

    const target = existing[0]
    if (!target) {
      return false
    }

    const now = new Date()
    await this.database.transaction(async (tx) => {
      await tx
        .delete(courseSheets)
        .where(and(eq(courseSheets.id, sheetId), eq(courseSheets.coursePackId, coursePackId)))

      const remaining = await tx
        .select({ id: courseSheets.id })
        .from(courseSheets)
        .where(
          and(
            eq(courseSheets.coursePackId, coursePackId),
            eq(courseSheets.category, target.category)
          )
        )
        .orderBy(asc(courseSheets.displayOrder), asc(courseSheets.createdAt))

      for (const [index, item] of remaining.entries()) {
        await tx
          .update(courseSheets)
          .set({ displayOrder: index })
          .where(eq(courseSheets.id, item.id))
      }

      await tx.update(coursePacks).set({ updatedAt: now }).where(eq(coursePacks.id, coursePackId))
    })

    return true
  }
}
