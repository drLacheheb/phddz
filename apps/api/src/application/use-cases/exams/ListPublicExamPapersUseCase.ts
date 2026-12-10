import type { ExamPaperFilterInput, PublicExamListResponseDto } from 'contracts'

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
    if (!hasActiveFilters(filters)) {
      const allRecords = await this.examPaperRepository.list({})
      return {
        items: allRecords.map(toExamPaperDto),
        facets: buildPublicExamFacets(allRecords)
      }
    }

    const [filteredRecords, allRecords] = await Promise.all([
      this.examPaperRepository.list(filters),
      this.examPaperRepository.list({})
    ])

    return {
      items: filteredRecords.map(toExamPaperDto),
      facets: buildPublicExamFacets(allRecords)
    }
  }
}
