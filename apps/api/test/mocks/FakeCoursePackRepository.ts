import type { CoursePackCountsDto, CoursePackFilterInput } from 'contracts'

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
} from '../../src/application/ports/ICoursePackRepository'
import type { FakeCategoryRepository } from './FakeCategoryRepository'

interface StoredPackEntry {
  id: string
  universityId: string
  materialId: string
  semester: CreateCoursePackRecordInput['semester']
  academicYear: string
  language: CreateCoursePackRecordInput['language']
  track: CreateCoursePackRecordInput['track']
  createdAt: Date
  updatedAt: Date
}

function computeCounts(sheets: StoredCourseSheetRecord[]): CoursePackCountsDto {
  const counts: CoursePackCountsDto = { cours: 0, td: 0, tp: 0, total: 0 }
  for (const sheet of sheets) {
    counts[sheet.category] += 1
    counts.total += 1
  }
  return counts
}

function sortSheets(sheets: StoredCourseSheetRecord[]): StoredCourseSheetRecord[] {
  return [...sheets].sort(
    (left, right) =>
      left.category.localeCompare(right.category) || left.displayOrder - right.displayOrder
  )
}

export class FakeCoursePackRepository implements ICoursePackRepository {
  private readonly packs = new Map<string, StoredPackEntry>()
  private readonly sheets = new Map<string, StoredCourseSheetRecord[]>()
  private readonly categoryRepository: FakeCategoryRepository
  private nextWriteError: Error | null = null

  constructor(categoryRepository: FakeCategoryRepository) {
    this.categoryRepository = categoryRepository
  }

  failNextWrite(error: Error): void {
    this.nextWriteError = error
  }

  private consumeWriteError(): void {
    if (!this.nextWriteError) {
      return
    }
    const error = this.nextWriteError
    this.nextWriteError = null
    throw error
  }

  private async hydratePack(entry: StoredPackEntry): Promise<StoredCoursePackDetailRecord> {
    const [university, material] = await Promise.all([
      this.categoryRepository.findById('universities', entry.universityId),
      this.categoryRepository.findById('materials', entry.materialId)
    ])
    if (!university || !material) {
      throw new Error('Missing category reference in fake course pack repository')
    }
    const packSheets = sortSheets(this.sheets.get(entry.id) ?? [])
    return {
      ...entry,
      universityName: university.name,
      materialName: material.name,
      counts: computeCounts(packSheets),
      sheets: packSheets
    }
  }

  private matchesCategoryAndMeta(
    record: StoredCoursePackRecord,
    filters: CoursePackFilterInput
  ): boolean {
    const exactChecks: [unknown, unknown][] = [
      [filters.universityId, record.universityId],
      [filters.materialId, record.materialId],
      [filters.semester, record.semester],
      [filters.academicYear, record.academicYear],
      [filters.language, record.language],
      [filters.track, record.track]
    ]
    const allExactMatch = exactChecks.every(
      ([expected, actual]) => expected === undefined || actual === expected
    )
    if (!allExactMatch) {
      return false
    }
    if (filters.hasCategory && record.counts[filters.hasCategory] === 0) {
      return false
    }
    const required = filters.requiredCategories ?? []
    return required.every((category) => record.counts[category] > 0)
  }

  private matchesFilters(record: StoredCoursePackRecord, filters: CoursePackFilterInput): boolean {
    if (!this.matchesCategoryAndMeta(record, filters)) {
      return false
    }
    const query = filters.query?.trim().toLowerCase()
    if (!query) {
      return true
    }
    const haystack = [
      record.materialName,
      record.universityName,
      record.semester,
      record.academicYear,
      record.track ?? ''
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(query)
  }

  async list(filters: CoursePackFilterInput): Promise<StoredCoursePackRecord[]> {
    const hydrated = await Promise.all(
      Array.from(this.packs.values()).map((entry) => this.hydratePack(entry))
    )
    return hydrated
      .filter((record) => this.matchesFilters(record, filters))
      .sort((left, right) => right.academicYear.localeCompare(left.academicYear))
  }

  async findById(id: string): Promise<StoredCoursePackDetailRecord | null> {
    const entry = this.packs.get(id)
    if (!entry) {
      return null
    }
    return this.hydratePack(entry)
  }

  async create(input: CreateCoursePackRecordInput): Promise<StoredCoursePackDetailRecord> {
    this.consumeWriteError()
    const entry: StoredPackEntry = {
      id: input.id,
      universityId: input.universityId,
      materialId: input.materialId,
      semester: input.semester,
      academicYear: input.academicYear,
      language: input.language,
      track: input.track,
      createdAt: input.now,
      updatedAt: input.now
    }
    this.packs.set(entry.id, entry)
    this.sheets.set(entry.id, [])
    return this.hydratePack(entry)
  }

  async update(input: UpdateCoursePackRecordInput): Promise<StoredCoursePackDetailRecord | null> {
    this.consumeWriteError()
    const existing = this.packs.get(input.id)
    if (!existing) {
      return null
    }
    const updated: StoredPackEntry = {
      ...existing,
      universityId: input.universityId,
      materialId: input.materialId,
      semester: input.semester,
      academicYear: input.academicYear,
      language: input.language,
      track: input.track,
      updatedAt: input.now
    }
    this.packs.set(updated.id, updated)
    return this.hydratePack(updated)
  }

  delete(id: string): Promise<boolean> {
    this.sheets.delete(id)
    return Promise.resolve(this.packs.delete(id))
  }

  addSheets(
    coursePackId: string,
    sheets: CreateCourseSheetRecordInput[]
  ): Promise<StoredCourseSheetRecord[]> {
    this.consumeWriteError()
    const current = this.sheets.get(coursePackId) ?? []
    const inserted: StoredCourseSheetRecord[] = sheets.map((sheet) => ({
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
    this.sheets.set(coursePackId, [...current, ...inserted])
    return Promise.resolve(inserted)
  }

  updateSheet(input: UpdateCourseSheetRecordInput): Promise<StoredCourseSheetRecord | null> {
    this.consumeWriteError()
    const list = this.sheets.get(input.coursePackId) ?? []
    const index = list.findIndex((sheet) => sheet.id === input.id)
    const existing = list[index]
    if (!existing) {
      return Promise.resolve(null)
    }
    const updated: StoredCourseSheetRecord = {
      ...existing,
      title: input.title,
      storageKey: input.storageKey,
      fileSizeBytes: input.fileSizeBytes,
      updatedAt: input.now
    }
    const next = [...list]
    next[index] = updated
    this.sheets.set(input.coursePackId, next)
    return Promise.resolve(updated)
  }

  reorderSheets(input: ReorderCourseSheetsRecordInput): Promise<StoredCourseSheetRecord[]> {
    this.consumeWriteError()
    const list = this.sheets.get(input.coursePackId) ?? []
    const orderById = new Map(input.sheetIds.map((id, index) => [id, index]))
    const next = list.map((sheet) => {
      if (sheet.category !== input.category) {
        return sheet
      }
      const nextOrder = orderById.get(sheet.id)
      return nextOrder === undefined
        ? sheet
        : { ...sheet, displayOrder: nextOrder, updatedAt: input.now }
    })
    this.sheets.set(input.coursePackId, next)
    return Promise.resolve(
      next
        .filter((sheet) => sheet.category === input.category)
        .sort((left, right) => left.displayOrder - right.displayOrder)
    )
  }

  deleteSheet(coursePackId: string, sheetId: string): Promise<boolean> {
    const list = this.sheets.get(coursePackId) ?? []
    const target = list.find((sheet) => sheet.id === sheetId)
    if (!target) {
      return Promise.resolve(false)
    }
    let categoryOrder = 0
    const next = list
      .filter((sheet) => sheet.id !== sheetId)
      .map((sheet) => {
        if (sheet.category !== target.category) {
          return sheet
        }
        const reindexed = { ...sheet, displayOrder: categoryOrder }
        categoryOrder += 1
        return reindexed
      })
    this.sheets.set(coursePackId, next)
    return Promise.resolve(true)
  }
}
