import type {
  DocumentLanguage,
  ExamCoefficient,
  ExamPaperFilterInput,
  ExamPaperMaterialDto
} from 'contracts'
import { and, asc, desc, eq, inArray, type SQL } from 'drizzle-orm'

import type {
  CreateExamPaperRecordInput,
  IExamPaperRepository,
  StoredExamPaperRecord,
  UpdateExamPaperRecordInput
} from '../../application/ports/IExamPaperRepository'
import type { AppDatabase } from '../db'
import { examPaperMaterials, examPapers, materials, specialties, universities } from '../db/schema'

interface JoinedExamRow {
  id: string
  universityId: string
  universityName: string
  specialtyId: string
  specialtyName: string
  year: number
  coeff: number
  language: string
  storageKey: string
  fileSizeBytes: number
  createdAt: Date
  updatedAt: Date
}

function toCoeff(value: number): ExamCoefficient {
  return value === 1 ? 1 : 3
}

function toLanguage(value: string): DocumentLanguage {
  return value === 'EN' ? 'EN' : 'FR'
}

async function loadMaterialsMap(
  database: AppDatabase,
  examIds: string[]
): Promise<Map<string, ExamPaperMaterialDto[]>> {
  const result = new Map<string, ExamPaperMaterialDto[]>()
  if (examIds.length === 0) {
    return result
  }

  const rows = await database
    .select({
      examPaperId: examPaperMaterials.examPaperId,
      materialId: materials.id,
      materialName: materials.name
    })
    .from(examPaperMaterials)
    .innerJoin(materials, eq(examPaperMaterials.materialId, materials.id))
    .where(inArray(examPaperMaterials.examPaperId, examIds))
    .orderBy(asc(materials.name))

  for (const row of rows) {
    const list = result.get(row.examPaperId) ?? []
    list.push({ id: row.materialId, name: row.materialName })
    result.set(row.examPaperId, list)
  }

  return result
}

function toStoredRecord(
  row: JoinedExamRow,
  attachedMaterials: ExamPaperMaterialDto[]
): StoredExamPaperRecord {
  return {
    id: row.id,
    universityId: row.universityId,
    universityName: row.universityName,
    specialtyId: row.specialtyId,
    specialtyName: row.specialtyName,
    year: row.year,
    coeff: toCoeff(row.coeff),
    language: toLanguage(row.language),
    materials: attachedMaterials,
    storageKey: row.storageKey,
    fileSizeBytes: row.fileSizeBytes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}

function buildSqlConditions(filters: ExamPaperFilterInput): SQL[] {
  const conditions: SQL[] = []
  if (filters.universityId) {
    conditions.push(eq(examPapers.universityId, filters.universityId))
  }
  if (filters.specialtyId) {
    conditions.push(eq(examPapers.specialtyId, filters.specialtyId))
  }
  if (filters.year !== undefined) {
    conditions.push(eq(examPapers.year, filters.year))
  }
  if (filters.coeff !== undefined) {
    conditions.push(eq(examPapers.coeff, filters.coeff))
  }
  if (filters.language) {
    conditions.push(eq(examPapers.language, filters.language))
  }
  return conditions
}

function collectRequiredMaterialIds(filters: ExamPaperFilterInput): string[] {
  const required = new Set<string>()
  if (filters.materialId) {
    required.add(filters.materialId)
  }
  for (const materialId of filters.materialIds ?? []) {
    required.add(materialId)
  }
  return Array.from(required)
}

function matchesMaterials(record: StoredExamPaperRecord, requiredMaterialIds: string[]): boolean {
  if (requiredMaterialIds.length === 0) {
    return true
  }
  const recordMaterialIds = new Set(record.materials.map((material) => material.id))
  return requiredMaterialIds.every((materialId) => recordMaterialIds.has(materialId))
}

function matchesSearchAndMaterial(
  record: StoredExamPaperRecord,
  filters: ExamPaperFilterInput
): boolean {
  if (!matchesMaterials(record, collectRequiredMaterialIds(filters))) {
    return false
  }

  const query = filters.query?.trim().toLowerCase()
  if (!query) {
    return true
  }

  const haystack = [
    record.specialtyName,
    record.universityName,
    String(record.year),
    record.language,
    `c${String(record.coeff)}`,
    `coeff ${String(record.coeff)}`,
    ...record.materials.map((material) => material.name)
  ]
    .join(' ')
    .toLowerCase()

  return haystack.includes(query)
}

function baseExamQuery(database: AppDatabase) {
  return database
    .select({
      id: examPapers.id,
      universityId: examPapers.universityId,
      universityName: universities.name,
      specialtyId: examPapers.specialtyId,
      specialtyName: specialties.name,
      year: examPapers.year,
      coeff: examPapers.coeff,
      language: examPapers.language,
      storageKey: examPapers.storageKey,
      fileSizeBytes: examPapers.fileSizeBytes,
      createdAt: examPapers.createdAt,
      updatedAt: examPapers.updatedAt
    })
    .from(examPapers)
    .innerJoin(universities, eq(examPapers.universityId, universities.id))
    .innerJoin(specialties, eq(examPapers.specialtyId, specialties.id))
}

export class DrizzleExamPaperRepository implements IExamPaperRepository {
  private readonly database: AppDatabase

  constructor(database: AppDatabase) {
    this.database = database
  }

  async list(filters: ExamPaperFilterInput): Promise<StoredExamPaperRecord[]> {
    const conditions = buildSqlConditions(filters)
    const query = baseExamQuery(this.database)
    const rows =
      conditions.length > 0
        ? await query
            .where(and(...conditions))
            .orderBy(desc(examPapers.year), desc(examPapers.createdAt))
        : await query.orderBy(desc(examPapers.year), desc(examPapers.createdAt))

    const materialsMap = await loadMaterialsMap(
      this.database,
      rows.map((row) => row.id)
    )
    return rows
      .map((row) => toStoredRecord(row, materialsMap.get(row.id) ?? []))
      .filter((record) => matchesSearchAndMaterial(record, filters))
  }

  async findById(id: string): Promise<StoredExamPaperRecord | null> {
    const rows = await baseExamQuery(this.database).where(eq(examPapers.id, id)).limit(1)
    const row = rows[0]
    if (!row) {
      return null
    }

    const materialsMap = await loadMaterialsMap(this.database, [row.id])
    return toStoredRecord(row, materialsMap.get(row.id) ?? [])
  }

  async create(input: CreateExamPaperRecordInput): Promise<StoredExamPaperRecord> {
    await this.database.transaction(async (tx) => {
      await tx.insert(examPapers).values({
        id: input.id,
        universityId: input.universityId,
        specialtyId: input.specialtyId,
        year: input.year,
        coeff: input.coeff,
        language: input.language,
        storageKey: input.storageKey,
        fileSizeBytes: input.fileSizeBytes,
        createdAt: input.now,
        updatedAt: input.now
      })

      await tx.insert(examPaperMaterials).values(
        input.materialIds.map((materialId) => ({
          examPaperId: input.id,
          materialId
        }))
      )
    })

    const created = await this.findById(input.id)
    if (!created) {
      throw new Error(`Failed to reload created exam paper: ${input.id}`)
    }
    return created
  }

  async update(input: UpdateExamPaperRecordInput): Promise<StoredExamPaperRecord | null> {
    await this.database.transaction(async (tx) => {
      await tx
        .update(examPapers)
        .set({
          universityId: input.universityId,
          specialtyId: input.specialtyId,
          year: input.year,
          coeff: input.coeff,
          language: input.language,
          storageKey: input.storageKey,
          fileSizeBytes: input.fileSizeBytes,
          updatedAt: input.now
        })
        .where(eq(examPapers.id, input.id))

      await tx.delete(examPaperMaterials).where(eq(examPaperMaterials.examPaperId, input.id))

      await tx.insert(examPaperMaterials).values(
        input.materialIds.map((materialId) => ({
          examPaperId: input.id,
          materialId
        }))
      )
    })

    return this.findById(input.id)
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.database
      .select({ id: examPapers.id })
      .from(examPapers)
      .where(eq(examPapers.id, id))
      .limit(1)

    if (existing.length === 0) {
      return false
    }

    await this.database.transaction(async (tx) => {
      await tx.delete(examPaperMaterials).where(eq(examPaperMaterials.examPaperId, id))
      await tx.delete(examPapers).where(eq(examPapers.id, id))
    })

    return true
  }
}
