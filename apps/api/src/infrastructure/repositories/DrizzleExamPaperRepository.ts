import type { ExamPaperFilterInput } from 'contracts'
import { and, asc, desc, eq, inArray } from 'drizzle-orm'

import type {
  CreateExamPaperRecordInput,
  IExamPaperRepository,
  StoredExamPaperRecord,
  UpdateExamPaperRecordInput
} from '../../application/ports/IExamPaperRepository'
import type { AppDatabase } from '../db'
import { examPaperMaterials, examPapers, materials, specialties, universities } from '../db/schema'
import {
  type AttachedExamMaterial,
  buildExamSqlConditions,
  matchesExamSearchAndMaterial,
  toStoredExamRecord
} from './examPaperRepositoryHelpers'

async function loadMaterialsMap(
  database: AppDatabase,
  examIds: string[]
): Promise<Map<string, AttachedExamMaterial[]>> {
  const result = new Map<string, AttachedExamMaterial[]>()
  if (examIds.length === 0) {
    return result
  }

  const rows = await database
    .select({
      examPaperId: examPaperMaterials.examPaperId,
      materialId: materials.id,
      materialName: materials.name,
      materialAliases: materials.aliases
    })
    .from(examPaperMaterials)
    .innerJoin(materials, eq(examPaperMaterials.materialId, materials.id))
    .where(inArray(examPaperMaterials.examPaperId, examIds))
    .orderBy(asc(materials.name))

  for (const row of rows) {
    const list = result.get(row.examPaperId) ?? []
    list.push({
      id: row.materialId,
      name: row.materialName,
      aliases: Array.isArray(row.materialAliases) ? row.materialAliases : []
    })
    result.set(row.examPaperId, list)
  }

  return result
}

function baseExamQuery(database: AppDatabase) {
  return database
    .select({
      id: examPapers.id,
      universityId: examPapers.universityId,
      universityName: universities.name,
      universityAliases: universities.aliases,
      specialtyId: examPapers.specialtyId,
      specialtyName: specialties.name,
      specialtyAliases: specialties.aliases,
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
    const conditions = buildExamSqlConditions(filters)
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
      .filter((row) => matchesExamSearchAndMaterial(row, materialsMap.get(row.id) ?? [], filters))
      .map((row) => toStoredExamRecord(row, materialsMap.get(row.id) ?? []))
  }

  async findById(id: string): Promise<StoredExamPaperRecord | null> {
    const rows = await baseExamQuery(this.database).where(eq(examPapers.id, id)).limit(1)
    const row = rows[0]
    if (!row) {
      return null
    }

    const materialsMap = await loadMaterialsMap(this.database, [row.id])
    return toStoredExamRecord(row, materialsMap.get(row.id) ?? [])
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
