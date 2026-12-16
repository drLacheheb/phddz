import { type AdminExamListResponseDto, type ExamPaperFilterInput, paginateItems } from 'contracts'

import type { IExamPaperRepository, StoredExamPaperRecord } from '../../ports/IExamPaperRepository'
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

function collectAvailableYears(records: readonly StoredExamPaperRecord[]): number[] {
  return Array.from(new Set(records.map((record) => record.year))).sort(
    (left, right) => right - left
  )
}

export class ListExamPapersUseCase {
  private readonly examPaperRepository: IExamPaperRepository

  constructor(examPaperRepository: IExamPaperRepository) {
    this.examPaperRepository = examPaperRepository
  }

  async execute(filters: ExamPaperFilterInput = {}): Promise<AdminExamListResponseDto> {
    if (this.examPaperRepository.listPage && this.examPaperRepository.getAdminSummary) {
      const [pageSlice, summary] = await Promise.all([
        this.examPaperRepository.listPage(filters),
        this.examPaperRepository.getAdminSummary()
      ])
      return {
        items: pageSlice.items.map(toExamPaperDto),
        pagination: pageSlice.pagination,
        totalCount: summary.totalCount,
        availableYears: summary.availableYears
      }
    }

    const pageRequest = { page: filters.page, pageSize: filters.pageSize }
    if (!hasActiveFilters(filters)) {
      const allRecords = await this.examPaperRepository.list({})
      const pageSlice = paginateItems(allRecords, pageRequest)
      return {
        items: pageSlice.items.map(toExamPaperDto),
        pagination: pageSlice.pagination,
        totalCount: allRecords.length,
        availableYears: collectAvailableYears(allRecords)
      }
    }

    const [filteredRecords, allRecords] = await Promise.all([
      this.examPaperRepository.list(filters),
      this.examPaperRepository.list({})
    ])
    const pageSlice = paginateItems(filteredRecords, pageRequest)
    return {
      items: pageSlice.items.map(toExamPaperDto),
      pagination: pageSlice.pagination,
      totalCount: allRecords.length,
      availableYears: collectAvailableYears(allRecords)
    }
  }
}
