import type {
  DocumentLanguage,
  ExamCoefficient,
  ExamPaperFilterInput,
  ExamPaperMaterialDto
} from 'contracts'
import { and, eq, exists, type SQL, sql } from 'drizzle-orm'

import type { StoredExamPaperRecord } from '../../application/ports/IExamPaperRepository'
import { normalizeSearchText, tokenizeSearchQuery } from '../../domain/search/searchMatching'
import type { AppDatabase } from '../db'
import { examPaperMaterials, examPapers } from '../db/schema'

export interface JoinedExamRow {
  id: string
  universityId: string
  universityName: string
  universityAliases: string[]
  specialtyId: string
  specialtyName: string
  specialtyAliases: string[]
  year: number
  coeff: number
  language: string
  storageKey: string
  fileSizeBytes: number
  createdAt: Date
  updatedAt: Date
}

export interface AttachedExamMaterial extends ExamPaperMaterialDto {
  aliases: string[]
}

export function toCoeff(value: number): ExamCoefficient {
  return value === 1 ? 1 : 3
}

export function toLanguage(value: string): DocumentLanguage {
  return value === 'EN' ? 'EN' : 'FR'
}

export function toStoredExamRecord(
  row: JoinedExamRow,
  attachedMaterials: AttachedExamMaterial[]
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
    materials: attachedMaterials.map(({ id, name }) => ({ id, name })),
    storageKey: row.storageKey,
    fileSizeBytes: row.fileSizeBytes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}

export function collectRequiredMaterialIds(filters: ExamPaperFilterInput): string[] {
  const required = new Set<string>()
  if (filters.materialId) {
    required.add(filters.materialId)
  }
  for (const materialId of filters.materialIds ?? []) {
    required.add(materialId)
  }
  return Array.from(required)
}

export function buildExamSqlConditions(
  database: AppDatabase,
  filters: ExamPaperFilterInput
): SQL[] {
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
  for (const materialId of collectRequiredMaterialIds(filters)) {
    conditions.push(
      exists(
        database
          .select({ one: sql`1` })
          .from(examPaperMaterials)
          .where(
            and(
              eq(examPaperMaterials.examPaperId, examPapers.id),
              eq(examPaperMaterials.materialId, materialId)
            )
          )
      )
    )
  }
  return conditions
}

export function matchesExamSearchAndMaterial(
  row: JoinedExamRow,
  attachedMaterials: AttachedExamMaterial[],
  filters: ExamPaperFilterInput
): boolean {
  const requiredIds = collectRequiredMaterialIds(filters)
  if (requiredIds.length > 0) {
    const recordIds = new Set(attachedMaterials.map((material) => material.id))
    if (!requiredIds.every((id) => recordIds.has(id))) {
      return false
    }
  }

  const terms = tokenizeSearchQuery(filters.query ?? '')
  if (terms.length === 0) {
    return true
  }

  const haystack = normalizeSearchText(
    [
      row.specialtyName,
      ...(Array.isArray(row.specialtyAliases) ? row.specialtyAliases : []),
      row.universityName,
      ...(Array.isArray(row.universityAliases) ? row.universityAliases : []),
      String(row.year),
      row.language,
      `c${String(row.coeff)}`,
      `coeff ${String(row.coeff)}`,
      ...attachedMaterials.flatMap((material) => [material.name, ...material.aliases])
    ].join(' ')
  )

  return terms.every((term) => haystack.includes(term))
}
