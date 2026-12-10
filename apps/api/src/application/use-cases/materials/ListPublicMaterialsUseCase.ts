import type {
  PublicMaterialListFilterInput,
  PublicMaterialListResponseDto,
  PublicMaterialSummaryDto
} from 'contracts'

import type { ICategoryRepository } from '../../ports/ICategoryRepository'
import type { ICoursePackRepository } from '../../ports/ICoursePackRepository'
import type { IExamPaperRepository } from '../../ports/IExamPaperRepository'
import { buildMaterialSummaries } from './buildMaterialSummaries'

function matchesFilters(
  material: PublicMaterialSummaryDto,
  filters: PublicMaterialListFilterInput
): boolean {
  const query = filters.query?.trim().toLowerCase() ?? ''
  if (query && !material.name.toLowerCase().includes(query)) {
    return false
  }
  if (filters.only === 'exams') {
    return material.examCount > 0
  }
  if (filters.only === 'courses') {
    return material.coursePackCount > 0
  }
  return true
}

export class ListPublicMaterialsUseCase {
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

  async execute(
    filters: PublicMaterialListFilterInput = {}
  ): Promise<PublicMaterialListResponseDto> {
    const [catalog, exams, coursePacks] = await Promise.all([
      this.categoryRepository.listCatalog(),
      this.examPaperRepository.list({}),
      this.coursePackRepository.list({})
    ])

    const summaries = buildMaterialSummaries(catalog.materials, { exams, coursePacks })

    return {
      items: summaries.filter((material) => matchesFilters(material, filters)),
      totalMaterials: summaries.length
    }
  }
}
