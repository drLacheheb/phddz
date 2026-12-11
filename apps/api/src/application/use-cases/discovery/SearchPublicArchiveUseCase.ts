import type { PublicSearchResponseDto } from 'contracts'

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

function examSearchCandidate(exam: StoredExamPaperRecord) {
  return {
    fields: [
      exam.universityName,
      exam.specialtyName,
      String(exam.year),
      `coeff ${String(exam.coeff)}`,
      exam.language,
      ...exam.materials.map((material) => material.name)
    ],
    timestamp: exam.updatedAt
  }
}

function packSearchCandidate(pack: StoredCoursePackRecord) {
  return {
    fields: [
      pack.universityName,
      pack.materialName,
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
    const nonEmptyPacks = coursePacks.filter((pack) => pack.counts.total > 0)
    const activeMaterials = buildMaterialSummaries(catalog.materials, {
      exams,
      coursePacks: nonEmptyPacks
    })

    return {
      query,
      exams: rankSearchMatches(exams, terms, examSearchCandidate).map(toExamPaperDto),
      coursePacks: rankSearchMatches(nonEmptyPacks, terms, packSearchCandidate).map(
        toCoursePackDto
      ),
      materials: rankSearchMatches(activeMaterials, terms, (material) => ({
        fields: [material.name],
        timestamp: new Date(material.updatedAt)
      }))
    }
  }
}
