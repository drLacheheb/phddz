import type { CategoryCatalogDto, PublicSearchResponseDto } from 'contracts'

import { rankSearchMatches, tokenizeSearchQuery } from '../../../domain'
import type { ICategoryRepository } from '../../ports/ICategoryRepository'
import type {
  ICoursePackRepository,
  StoredCoursePackRecord
} from '../../ports/ICoursePackRepository'
import type { IExamPaperRepository, StoredExamPaperRecord } from '../../ports/IExamPaperRepository'
import { toCoursePackDto } from '../courses/coursePackMapper'
import { toExamPaperDto } from '../exams/examPaperMapper'
import { buildMaterialSummaries } from '../materials/buildMaterialSummaries'

interface CategoryAliasLookup {
  universities: Map<string, readonly string[]>
  materials: Map<string, readonly string[]>
  specialties: Map<string, readonly string[]>
}

function buildAliasLookup(catalog: CategoryCatalogDto): CategoryAliasLookup {
  return {
    universities: new Map(catalog.universities.map((item) => [item.id, item.aliases])),
    materials: new Map(catalog.materials.map((item) => [item.id, item.aliases])),
    specialties: new Map(catalog.specialties.map((item) => [item.id, item.aliases]))
  }
}

function examSearchCandidate(exam: StoredExamPaperRecord, aliases: CategoryAliasLookup) {
  return {
    fields: [
      exam.universityName,
      ...(aliases.universities.get(exam.universityId) ?? []),
      exam.specialtyName,
      ...(aliases.specialties.get(exam.specialtyId) ?? []),
      String(exam.year),
      `coeff ${String(exam.coeff)}`,
      exam.language,
      ...exam.materials.flatMap((material) => [
        material.name,
        ...(aliases.materials.get(material.id) ?? [])
      ])
    ],
    timestamp: exam.updatedAt
  }
}

function packSearchCandidate(pack: StoredCoursePackRecord, aliases: CategoryAliasLookup) {
  return {
    fields: [
      pack.universityName,
      ...(aliases.universities.get(pack.universityId) ?? []),
      pack.materialName,
      ...(aliases.materials.get(pack.materialId) ?? []),
      pack.semester,
      pack.academicYear,
      pack.language,
      pack.track ?? ''
    ],
    timestamp: pack.updatedAt
  }
}

export class SearchPublicArchiveUseCase {
  private readonly categoryRepository: ICategoryRepository
  private readonly examPaperRepository: IExamPaperRepository
  private readonly coursePackRepository: ICoursePackRepository

  constructor(
    categoryRepository: ICategoryRepository,
    examPaperRepository: IExamPaperRepository,
    coursePackRepository: ICoursePackRepository
  ) {
    this.categoryRepository = categoryRepository
    this.examPaperRepository = examPaperRepository
    this.coursePackRepository = coursePackRepository
  }

  async execute(rawQuery: string): Promise<PublicSearchResponseDto> {
    const query = rawQuery.trim()
    const terms = tokenizeSearchQuery(query)
    if (terms.length === 0) {
      return { query, exams: [], coursePacks: [], materials: [] }
    }

    const [catalog, exams, coursePacks] = await Promise.all([
      this.categoryRepository.listCatalog(),
      this.examPaperRepository.list({}),
      this.coursePackRepository.list({})
    ])
    const aliases = buildAliasLookup(catalog)
    const nonEmptyPacks = coursePacks.filter((pack) => pack.counts.total > 0)
    const activeMaterials = buildMaterialSummaries(catalog.materials, {
      exams,
      coursePacks: nonEmptyPacks
    })

    return {
      query,
      exams: rankSearchMatches(exams, terms, (exam) => examSearchCandidate(exam, aliases)).map(
        toExamPaperDto
      ),
      coursePacks: rankSearchMatches(nonEmptyPacks, terms, (pack) =>
        packSearchCandidate(pack, aliases)
      ).map(toCoursePackDto),
      materials: rankSearchMatches(activeMaterials, terms, (material) => ({
        fields: [material.name, ...(aliases.materials.get(material.id) ?? [])],
        timestamp: new Date(material.updatedAt)
      }))
    }
  }
}
