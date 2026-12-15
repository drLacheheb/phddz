import type { CategoryCatalogDto, CategoryItemDto, CategoryKind } from 'contracts'

import type {
  CreateCategoryRecordInput,
  ICategoryRepository,
  RenameCategoryRecordInput
} from '../../src/application/ports/ICategoryRepository'

interface StoredCategoryRecord {
  id: string
  name: string
  normalizedName: string
  aliases: string[]
  createdAt: Date
  updatedAt: Date
}

export class FakeCategoryRepository implements ICategoryRepository {
  private readonly records: Record<CategoryKind, Map<string, StoredCategoryRecord>> = {
    universities: new Map(),
    materials: new Map(),
    specialties: new Map()
  }

  private readonly linkedCounts: Record<CategoryKind, Map<string, number>> = {
    universities: new Map(),
    materials: new Map(),
    specialties: new Map()
  }

  setLinkedPapersCount(kind: CategoryKind, id: string, total: number): void {
    this.linkedCounts[kind].set(id, total)
  }

  private toDto(kind: CategoryKind, record: StoredCategoryRecord): CategoryItemDto {
    return {
      id: record.id,
      name: record.name,
      aliases: record.aliases,
      linkedPapersCount: this.linkedCounts[kind].get(record.id) ?? 0,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString()
    }
  }

  private listSorted(kind: CategoryKind): CategoryItemDto[] {
    return Array.from(this.records[kind].values())
      .sort((left, right) => left.name.localeCompare(right.name))
      .map((record) => this.toDto(kind, record))
  }

  listCatalog(): Promise<CategoryCatalogDto> {
    return Promise.resolve({
      universities: this.listSorted('universities'),
      materials: this.listSorted('materials'),
      specialties: this.listSorted('specialties')
    })
  }

  findById(kind: CategoryKind, id: string): Promise<CategoryItemDto | null> {
    const record = this.records[kind].get(id)
    return Promise.resolve(record ? this.toDto(kind, record) : null)
  }

  findByNormalizedName(
    kind: CategoryKind,
    normalizedName: string
  ): Promise<CategoryItemDto | null> {
    for (const record of this.records[kind].values()) {
      if (record.normalizedName === normalizedName) {
        return Promise.resolve(this.toDto(kind, record))
      }
    }
    return Promise.resolve(null)
  }

  findManyByIds(kind: CategoryKind, ids: string[]): Promise<CategoryItemDto[]> {
    const idSet = new Set(ids)
    const found: CategoryItemDto[] = []
    for (const record of this.records[kind].values()) {
      if (idSet.has(record.id)) {
        found.push(this.toDto(kind, record))
      }
    }
    return Promise.resolve(found)
  }

  create(kind: CategoryKind, input: CreateCategoryRecordInput): Promise<CategoryItemDto> {
    const record: StoredCategoryRecord = {
      id: input.id,
      name: input.name,
      normalizedName: input.normalizedName,
      aliases: input.aliases ?? [],
      createdAt: input.now,
      updatedAt: input.now
    }
    this.records[kind].set(record.id, record)
    return Promise.resolve(this.toDto(kind, record))
  }

  rename(kind: CategoryKind, input: RenameCategoryRecordInput): Promise<CategoryItemDto | null> {
    const existing = this.records[kind].get(input.id)
    if (!existing) {
      return Promise.resolve(null)
    }

    const updated: StoredCategoryRecord = {
      ...existing,
      name: input.name,
      normalizedName: input.normalizedName,
      aliases: input.aliases ?? existing.aliases,
      updatedAt: input.now
    }
    this.records[kind].set(updated.id, updated)
    return Promise.resolve(this.toDto(kind, updated))
  }

  delete(kind: CategoryKind, id: string): Promise<boolean> {
    return Promise.resolve(this.records[kind].delete(id))
  }
}
