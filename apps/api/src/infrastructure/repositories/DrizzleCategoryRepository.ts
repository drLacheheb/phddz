import type { CategoryCatalogDto, CategoryItemDto, CategoryKind } from 'contracts'
import { asc, count, eq, inArray } from 'drizzle-orm'

import type {
  CreateCategoryRecordInput,
  ICategoryRepository,
  RenameCategoryRecordInput
} from '../../application/ports/ICategoryRepository'
import { DomainError } from '../../domain/errors/DomainError'
import type { AppDatabase } from '../db'
import {
  coursePacks,
  examPaperMaterials,
  examPapers,
  materials,
  specialties,
  universities
} from '../db/schema'

function extractErrorCode(value: unknown): string | undefined {
  if (typeof value !== 'object' || value === null || !('code' in value)) {
    return undefined
  }
  return typeof value.code === 'string' ? value.code : undefined
}

function isUniqueConstraintError(error: unknown): boolean {
  const directCode = extractErrorCode(error)
  const causeCode =
    typeof error === 'object' && error !== null && 'cause' in error
      ? extractErrorCode(error.cause)
      : undefined
  if (directCode === '23505' || causeCode === '23505') {
    return true
  }
  const message = error instanceof Error ? error.message : String(error)
  return message.includes('duplicate key value violates unique constraint')
}

interface RawCategoryRow {
  id: string
  name: string
  normalizedName: string
  aliases: string[]
  createdAt: Date
  updatedAt: Date
}

function getCategoryTable(kind: CategoryKind) {
  switch (kind) {
    case 'universities':
      return universities
    case 'materials':
      return materials
    case 'specialties':
      return specialties
  }
}

function toCategoryItemDto(row: RawCategoryRow, linkedPapersCount: number): CategoryItemDto {
  return {
    id: row.id,
    name: row.name,
    aliases: Array.isArray(row.aliases) ? row.aliases : [],
    linkedPapersCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

async function combineCounts(
  queries: Promise<{ id: string; total: number }[]>[]
): Promise<Map<string, number>> {
  const counts = new Map<string, number>()
  const groups = await Promise.all(queries)
  for (const rows of groups) {
    for (const row of rows) {
      counts.set(row.id, (counts.get(row.id) ?? 0) + row.total)
    }
  }
  return counts
}

function fetchLinkedCounts(
  database: AppDatabase,
  kind: CategoryKind
): Promise<Map<string, number>> {
  if (kind === 'universities') {
    return combineCounts([
      database
        .select({ id: examPapers.universityId, total: count() })
        .from(examPapers)
        .groupBy(examPapers.universityId),
      database
        .select({ id: coursePacks.universityId, total: count() })
        .from(coursePacks)
        .groupBy(coursePacks.universityId)
    ])
  }

  if (kind === 'specialties') {
    return combineCounts([
      database
        .select({ id: examPapers.specialtyId, total: count() })
        .from(examPapers)
        .groupBy(examPapers.specialtyId)
    ])
  }

  return combineCounts([
    database
      .select({ id: examPaperMaterials.materialId, total: count() })
      .from(examPaperMaterials)
      .groupBy(examPaperMaterials.materialId),
    database
      .select({ id: coursePacks.materialId, total: count() })
      .from(coursePacks)
      .groupBy(coursePacks.materialId)
  ])
}

async function sumSingleCounts(queries: Promise<{ total: number }[]>[]): Promise<number> {
  const results = await Promise.all(queries)
  return results.reduce((sum, rows) => sum + (rows[0]?.total ?? 0), 0)
}

function fetchLinkedCountForId(
  database: AppDatabase,
  kind: CategoryKind,
  id: string
): Promise<number> {
  if (kind === 'universities') {
    return sumSingleCounts([
      database.select({ total: count() }).from(examPapers).where(eq(examPapers.universityId, id)),
      database.select({ total: count() }).from(coursePacks).where(eq(coursePacks.universityId, id))
    ])
  }

  if (kind === 'specialties') {
    return sumSingleCounts([
      database.select({ total: count() }).from(examPapers).where(eq(examPapers.specialtyId, id))
    ])
  }

  return sumSingleCounts([
    database
      .select({ total: count() })
      .from(examPaperMaterials)
      .where(eq(examPaperMaterials.materialId, id)),
    database.select({ total: count() }).from(coursePacks).where(eq(coursePacks.materialId, id))
  ])
}

async function listByKind(database: AppDatabase, kind: CategoryKind): Promise<CategoryItemDto[]> {
  const table = getCategoryTable(kind)
  const [rows, counts] = await Promise.all([
    database.select().from(table).orderBy(asc(table.name)),
    fetchLinkedCounts(database, kind)
  ])

  return rows.map((row) => toCategoryItemDto(row, counts.get(row.id) ?? 0))
}

export class DrizzleCategoryRepository implements ICategoryRepository {
  private readonly database: AppDatabase

  constructor(database: AppDatabase) {
    this.database = database
  }

  async listCatalog(): Promise<CategoryCatalogDto> {
    const [universityList, materialList, specialtyList] = await Promise.all([
      listByKind(this.database, 'universities'),
      listByKind(this.database, 'materials'),
      listByKind(this.database, 'specialties')
    ])

    return {
      universities: universityList,
      materials: materialList,
      specialties: specialtyList
    }
  }

  async findById(kind: CategoryKind, id: string): Promise<CategoryItemDto | null> {
    const table = getCategoryTable(kind)
    const rows = await this.database.select().from(table).where(eq(table.id, id)).limit(1)
    const row = rows[0]

    if (!row) {
      return null
    }

    const linkedPapersCount = await fetchLinkedCountForId(this.database, kind, row.id)
    return toCategoryItemDto(row, linkedPapersCount)
  }

  async findByNormalizedName(
    kind: CategoryKind,
    normalizedName: string
  ): Promise<CategoryItemDto | null> {
    const table = getCategoryTable(kind)
    const rows = await this.database
      .select()
      .from(table)
      .where(eq(table.normalizedName, normalizedName))
      .limit(1)
    const row = rows[0]

    if (!row) {
      return null
    }

    const linkedPapersCount = await fetchLinkedCountForId(this.database, kind, row.id)
    return toCategoryItemDto(row, linkedPapersCount)
  }

  async findManyByIds(kind: CategoryKind, ids: string[]): Promise<CategoryItemDto[]> {
    if (ids.length === 0) {
      return []
    }

    const table = getCategoryTable(kind)
    const rows = await this.database.select().from(table).where(inArray(table.id, ids))
    return rows.map((row) => toCategoryItemDto(row, 0))
  }

  async create(kind: CategoryKind, input: CreateCategoryRecordInput): Promise<CategoryItemDto> {
    const table = getCategoryTable(kind)
    const aliases = input.aliases ?? []
    try {
      await this.database.insert(table).values({
        id: input.id,
        name: input.name,
        normalizedName: input.normalizedName,
        aliases,
        createdAt: input.now,
        updatedAt: input.now
      })
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new DomainError('CONFLICT', `"${input.name}" already exists`)
      }
      throw error
    }

    return {
      id: input.id,
      name: input.name,
      aliases,
      linkedPapersCount: 0,
      createdAt: input.now.toISOString(),
      updatedAt: input.now.toISOString()
    }
  }

  async rename(
    kind: CategoryKind,
    input: RenameCategoryRecordInput
  ): Promise<CategoryItemDto | null> {
    const table = getCategoryTable(kind)
    try {
      await this.database
        .update(table)
        .set({
          name: input.name,
          normalizedName: input.normalizedName,
          ...(input.aliases !== undefined ? { aliases: input.aliases } : {}),
          updatedAt: input.now
        })
        .where(eq(table.id, input.id))
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new DomainError('CONFLICT', `"${input.name}" already exists`)
      }
      throw error
    }

    return this.findById(kind, input.id)
  }

  async delete(kind: CategoryKind, id: string): Promise<boolean> {
    const table = getCategoryTable(kind)
    const existing = await this.database
      .select({ id: table.id })
      .from(table)
      .where(eq(table.id, id))
      .limit(1)

    if (existing.length === 0) {
      return false
    }

    await this.database.delete(table).where(eq(table.id, id))
    return true
  }
}
