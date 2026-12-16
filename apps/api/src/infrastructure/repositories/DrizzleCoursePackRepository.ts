import type { CoursePackFilterInput, PaginatedSlice, PublicCoursePackFacetsDto } from 'contracts'
import { and, asc, eq, inArray } from 'drizzle-orm'

import type {
  CoursePackAdminSummary,
  CoursePackListOptions,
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
import { coursePacks, courseSheets } from '../db/schema'
import {
  computeCountsFromSheets,
  toStoredPackRecord,
  toStoredSheetRecord
} from './coursePackRepositoryHelpers'
import {
  basePackQuery,
  loadPackSheets,
  queryCoursePackAdminSummary,
  queryCoursePackList,
  queryCoursePackPage,
  queryCoursePackPublicFacets
} from './coursePackRepositoryQueries'

export class DrizzleCoursePackRepository implements ICoursePackRepository {
  private readonly database: AppDatabase

  constructor(database: AppDatabase) {
    this.database = database
  }

  list(
    filters: CoursePackFilterInput,
    options?: CoursePackListOptions
  ): Promise<StoredCoursePackRecord[]> {
    return queryCoursePackList(this.database, filters, options)
  }

  listPage(
    filters: CoursePackFilterInput,
    options?: CoursePackListOptions
  ): Promise<PaginatedSlice<StoredCoursePackRecord>> {
    return queryCoursePackPage(this.database, filters, options)
  }

  getAdminSummary(): Promise<CoursePackAdminSummary> {
    return queryCoursePackAdminSummary(this.database)
  }

  getPublicFacets(): Promise<PublicCoursePackFacetsDto> {
    return queryCoursePackPublicFacets(this.database)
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
