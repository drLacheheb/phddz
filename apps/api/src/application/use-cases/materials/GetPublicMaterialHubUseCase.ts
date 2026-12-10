import { type CategoryItemDto, getMaterialSlug, type PublicMaterialHubResponseDto } from 'contracts'

import { DomainError } from '../../../domain/errors/DomainError'
import type { ICategoryRepository } from '../../ports/ICategoryRepository'
import type { ICoursePackRepository } from '../../ports/ICoursePackRepository'
import type { IExamPaperRepository } from '../../ports/IExamPaperRepository'
import { toCoursePackDto } from '../courses/coursePackMapper'
import { toExamPaperDto } from '../exams/examPaperMapper'
import { buildMaterialSummaries } from './buildMaterialSummaries'

function findMaterialBySlugOrId(
  materials: CategoryItemDto[],
  slugOrId: string
): CategoryItemDto | undefined {
  const needle = slugOrId.trim().toLowerCase()
  return (
    materials.find((material) => getMaterialSlug(material) === needle) ??
    materials.find((material) => material.id === slugOrId.trim())
  )
}

export class GetPublicMaterialHubUseCase {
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

  async execute(slugOrId: string): Promise<PublicMaterialHubResponseDto> {
    const catalog = await this.categoryRepository.listCatalog()
    const material = findMaterialBySlugOrId(catalog.materials, slugOrId)
    if (!material) {
      throw new DomainError('NOT_FOUND', 'Material hub not found')
    }

    const [exams, coursePacks] = await Promise.all([
      this.examPaperRepository.list({ materialIds: [material.id] }),
      this.coursePackRepository.list({ materialId: material.id })
    ])
    const nonEmptyPacks = coursePacks.filter((pack) => pack.counts.total > 0)

    const [summary] = buildMaterialSummaries([material], { exams, coursePacks: nonEmptyPacks })
    if (!summary) {
      throw new DomainError('NOT_FOUND', 'Material hub not found')
    }

    return {
      material: summary,
      exams: exams.map(toExamPaperDto),
      coursePacks: nonEmptyPacks.map(toCoursePackDto)
    }
  }
}
