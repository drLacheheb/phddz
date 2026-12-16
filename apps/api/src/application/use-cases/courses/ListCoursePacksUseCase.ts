import {
  type AdminCoursePackListResponseDto,
  type CoursePackFilterInput,
  paginateItems
} from 'contracts'

import type {
  ICoursePackRepository,
  StoredCoursePackRecord
} from '../../ports/ICoursePackRepository'
import { toCoursePackDto } from './coursePackMapper'

function hasActiveFilters(filters: CoursePackFilterInput): boolean {
  const activeValues = [
    filters.query?.trim(),
    filters.universityId,
    filters.materialId,
    filters.semester,
    filters.academicYear,
    filters.language,
    filters.track,
    filters.hasCategory
  ]
  return activeValues.some(Boolean) || (filters.requiredCategories?.length ?? 0) > 0
}

function collectAvailableAcademicYears(records: readonly StoredCoursePackRecord[]): string[] {
  return Array.from(new Set(records.map((record) => record.academicYear))).sort((left, right) =>
    right.localeCompare(left)
  )
}

export class ListCoursePacksUseCase {
  private readonly coursePackRepository: ICoursePackRepository

  constructor(coursePackRepository: ICoursePackRepository) {
    this.coursePackRepository = coursePackRepository
  }

  async execute(filters: CoursePackFilterInput = {}): Promise<AdminCoursePackListResponseDto> {
    if (this.coursePackRepository.listPage && this.coursePackRepository.getAdminSummary) {
      const [pageSlice, summary] = await Promise.all([
        this.coursePackRepository.listPage(filters),
        this.coursePackRepository.getAdminSummary()
      ])
      return {
        items: pageSlice.items.map(toCoursePackDto),
        pagination: pageSlice.pagination,
        totalCount: summary.totalCount,
        availableAcademicYears: summary.availableAcademicYears
      }
    }

    const pageRequest = { page: filters.page, pageSize: filters.pageSize }
    if (!hasActiveFilters(filters)) {
      const allRecords = await this.coursePackRepository.list({})
      const pageSlice = paginateItems(allRecords, pageRequest)
      return {
        items: pageSlice.items.map(toCoursePackDto),
        pagination: pageSlice.pagination,
        totalCount: allRecords.length,
        availableAcademicYears: collectAvailableAcademicYears(allRecords)
      }
    }

    const [filteredRecords, allRecords] = await Promise.all([
      this.coursePackRepository.list(filters),
      this.coursePackRepository.list({})
    ])
    const pageSlice = paginateItems(filteredRecords, pageRequest)
    return {
      items: pageSlice.items.map(toCoursePackDto),
      pagination: pageSlice.pagination,
      totalCount: allRecords.length,
      availableAcademicYears: collectAvailableAcademicYears(allRecords)
    }
  }
}
