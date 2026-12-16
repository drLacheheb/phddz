import { type ExamPaperFilterInput, paginateItems, type PublicExamListResponseDto } from 'contracts'

import type { IExamPaperRepository } from '../../ports/IExamPaperRepository'
import { buildPublicExamFacets } from './buildPublicExamFacets'
import { toExamPaperDto } from './examPaperMapper'

function hasActiveFilters(filters: ExamPaperFilterInput): boolean {
  return (
    Boolean(filters.query?.trim()) ||
    Boolean(filters.universityId) ||
    Boolean(filters.specialtyId) ||
    Boolean(filters.materialId) ||
    Boolean(filters.materialIds?.length) ||
    filters.year !== undefined ||
    filters.coeff !== undefined ||
    filters.language !== undefined
  )
}

export class ListPublicExamPapersUseCase {
  private readonly examPaperRepository: IExamPaperRepository

  constructor(examPaperRepository: IExamPaperRepository) {
    this.examPaperRepository = examPaperRepository
  }

  async execute(filters: ExamPaperFilterInput = {}): Promise<PublicExamListResponseDto> {
    if (this.examPaperRepository.listPage && this.examPaperRepository.getPublicFacets) {
      const [pageSlice, facets] = await Promise.all([
        this.examPaperRepository.listPage(filters),
        this.examPaperRepository.getPublicFacets()
      ])
      return {
        items: pageSlice.items.map(toExamPaperDto),
        facets,
        pagination: pageSlice.pagination
      }
    }

    const pageRequest = { page: filters.page, pageSize: filters.pageSize }
    if (!hasActiveFilters(filters)) {
      const allRecords = await this.examPaperRepository.list({})
      const pageSlice = paginateItems(allRecords, pageRequest)
      return {
        items: pageSlice.items.map(toExamPaperDto),
        facets: buildPublicExamFacets(allRecords),
        pagination: pageSlice.pagination
      }
    }

    const [filteredRecords, allRecords] = await Promise.all([
      this.examPaperRepository.list(filters),
      this.examPaperRepository.list({})
    ])
    const pageSlice = paginateItems(filteredRecords, pageRequest)
    return {
      items: pageSlice.items.map(toExamPaperDto),
      facets: buildPublicExamFacets(allRecords),
      pagination: pageSlice.pagination
    }
  }
}
