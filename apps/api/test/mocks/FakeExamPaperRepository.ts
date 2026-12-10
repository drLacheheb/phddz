import type { ExamPaperFilterInput } from 'contracts'

import type {
  CreateExamPaperRecordInput,
  IExamPaperRepository,
  StoredExamPaperRecord,
  UpdateExamPaperRecordInput
} from '../../src/application/ports/IExamPaperRepository'
import type { FakeCategoryRepository } from './FakeCategoryRepository'

export class FakeExamPaperRepository implements IExamPaperRepository {
  private readonly items = new Map<string, StoredExamPaperRecord>()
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

  private async resolveRecord(
    input: CreateExamPaperRecordInput | UpdateExamPaperRecordInput,
    createdAt: Date
  ): Promise<StoredExamPaperRecord> {
    const [university, specialty, materials] = await Promise.all([
      this.categoryRepository.findById('universities', input.universityId),
      this.categoryRepository.findById('specialties', input.specialtyId),
      this.categoryRepository.findManyByIds('materials', input.materialIds)
    ])

    if (!university || !specialty) {
      throw new Error('Missing category reference in fake repository')
    }

    return {
      id: input.id,
      universityId: university.id,
      universityName: university.name,
      specialtyId: specialty.id,
      specialtyName: specialty.name,
      year: input.year,
      coeff: input.coeff,
      language: input.language,
      materials: materials
        .map((material) => ({ id: material.id, name: material.name }))
        .sort((left, right) => left.name.localeCompare(right.name)),
      storageKey: input.storageKey,
      fileSizeBytes: input.fileSizeBytes,
      createdAt,
      updatedAt: input.now
    }
  }

  private matchesSearchQuery(record: StoredExamPaperRecord, rawQuery: string | undefined): boolean {
    const query = rawQuery?.trim().toLowerCase()
    if (!query) {
      return true
    }
    const searchable = [
      record.specialtyName,
      record.universityName,
      String(record.year),
      ...record.materials.map((material) => material.name)
    ]
      .join(' ')
      .toLowerCase()
    return searchable.includes(query)
  }

  private matchesExactFields(
    record: StoredExamPaperRecord,
    filters: ExamPaperFilterInput
  ): boolean {
    if (filters.universityId && record.universityId !== filters.universityId) {
      return false
    }
    if (filters.specialtyId && record.specialtyId !== filters.specialtyId) {
      return false
    }
    if (filters.year !== undefined && record.year !== filters.year) {
      return false
    }
    if (filters.coeff !== undefined && record.coeff !== filters.coeff) {
      return false
    }
    return !filters.language || record.language === filters.language
  }

  private matchesMaterials(record: StoredExamPaperRecord, filters: ExamPaperFilterInput): boolean {
    const required = new Set<string>(filters.materialIds ?? [])
    if (filters.materialId) {
      required.add(filters.materialId)
    }
    if (required.size === 0) {
      return true
    }
    const owned = new Set(record.materials.map((material) => material.id))
    return Array.from(required).every((materialId) => owned.has(materialId))
  }

  private matchesFilters(record: StoredExamPaperRecord, filters: ExamPaperFilterInput): boolean {
    if (!this.matchesExactFields(record, filters)) {
      return false
    }
    if (!this.matchesMaterials(record, filters)) {
      return false
    }
    return this.matchesSearchQuery(record, filters.query)
  }

  async list(filters: ExamPaperFilterInput): Promise<StoredExamPaperRecord[]> {
    const refreshed = await Promise.all(
      Array.from(this.items.values()).map((item) =>
        this.resolveRecord(
          {
            id: item.id,
            universityId: item.universityId,
            specialtyId: item.specialtyId,
            year: item.year,
            coeff: item.coeff,
            language: item.language,
            materialIds: item.materials.map((material) => material.id),
            storageKey: item.storageKey,
            fileSizeBytes: item.fileSizeBytes,
            now: item.updatedAt
          },
          item.createdAt
        )
      )
    )

    return refreshed
      .filter((record) => this.matchesFilters(record, filters))
      .sort((left, right) => right.year - left.year)
  }

  async findById(id: string): Promise<StoredExamPaperRecord | null> {
    const item = this.items.get(id)
    if (!item) {
      return null
    }
    return this.resolveRecord(
      {
        id: item.id,
        universityId: item.universityId,
        specialtyId: item.specialtyId,
        year: item.year,
        coeff: item.coeff,
        language: item.language,
        materialIds: item.materials.map((material) => material.id),
        storageKey: item.storageKey,
        fileSizeBytes: item.fileSizeBytes,
        now: item.updatedAt
      },
      item.createdAt
    )
  }

  async create(input: CreateExamPaperRecordInput): Promise<StoredExamPaperRecord> {
    this.consumeWriteError()
    const record = await this.resolveRecord(input, input.now)
    this.items.set(record.id, record)
    return record
  }

  async update(input: UpdateExamPaperRecordInput): Promise<StoredExamPaperRecord | null> {
    this.consumeWriteError()
    const existing = this.items.get(input.id)
    if (!existing) {
      return null
    }
    const record = await this.resolveRecord(input, existing.createdAt)
    this.items.set(record.id, record)
    return record
  }

  delete(id: string): Promise<boolean> {
    return Promise.resolve(this.items.delete(id))
  }
}
