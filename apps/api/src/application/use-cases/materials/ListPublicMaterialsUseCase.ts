import type {
  PublicMaterialListFilterInput,
  PublicMaterialListResponseDto,
  PublicMaterialSummaryDto
} from 'contracts'

import { normalizeSearchText, tokenizeSearchQuery } from '../../../domain'
import type { ICategoryRepository } from '../../ports/ICategoryRepository'
import type { ICoursePackRepository } from '../../ports/ICoursePackRepository'
import type { IExamPaperRepository } from '../../ports/IExamPaperRepository'
import { buildMaterialSummaries } from './buildMaterialSummaries'

function matchesFilters(
  material: PublicMaterialSummaryDto,
  aliases: readonly string[],
  filters: PublicMaterialListFilterInput
): boolean {
  const terms = tokenizeSearchQuery(filters.query ?? '')
  if (terms.length > 0) {
    const haystack = normalizeSearchText([material.name, ...aliases].join(' '))
    if (!terms.every((term) => haystack.includes(term))) {
      return false
    }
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

    const aliasesById = new Map(catalog.materials.map((item) => [item.id, item.aliases]))
    const summaries = buildMaterialSummaries(catalog.materials, { exams, coursePacks })

    return {
      items: summaries.filter((material) =>
        matchesFilters(material, aliasesById.get(material.id) ?? [], filters)
      ),
      totalMaterials: summaries.length
    }
  }
}
