import {
  type CoursePackFilterInput,
  paginateItems,
  type PublicCoursePackListResponseDto
} from 'contracts'

import type { ICoursePackRepository } from '../../ports/ICoursePackRepository'
import { buildPublicCourseFacets } from './buildPublicCourseFacets'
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

export class ListPublicCoursePacksUseCase {
  private readonly coursePackRepository: ICoursePackRepository

  constructor(coursePackRepository: ICoursePackRepository) {
    this.coursePackRepository = coursePackRepository
  }

  async execute(filters: CoursePackFilterInput = {}): Promise<PublicCoursePackListResponseDto> {
    if (this.coursePackRepository.listPage && this.coursePackRepository.getPublicFacets) {
      const [pageSlice, facets] = await Promise.all([
        this.coursePackRepository.listPage(filters, { nonEmptyOnly: true }),
        this.coursePackRepository.getPublicFacets()
      ])
      return {
        items: pageSlice.items.map(toCoursePackDto),
        facets,
        pagination: pageSlice.pagination
      }
    }

    const pageRequest = { page: filters.page, pageSize: filters.pageSize }
    if (!hasActiveFilters(filters)) {
      const allNonEmpty = (await this.coursePackRepository.list({})).filter(
        (pack) => pack.counts.total > 0
      )
      const pageSlice = paginateItems(allNonEmpty, pageRequest)
      return {
        items: pageSlice.items.map(toCoursePackDto),
        facets: buildPublicCourseFacets(allNonEmpty),
        pagination: pageSlice.pagination
      }
    }

    const [filtered, all] = await Promise.all([
      this.coursePackRepository.list(filters),
      this.coursePackRepository.list({})
    ])
    const nonEmptyFiltered = filtered.filter((pack) => pack.counts.total > 0)
    const nonEmptyAll = all.filter((pack) => pack.counts.total > 0)
    const pageSlice = paginateItems(nonEmptyFiltered, pageRequest)

    return {
      items: pageSlice.items.map(toCoursePackDto),
      facets: buildPublicCourseFacets(nonEmptyAll),
      pagination: pageSlice.pagination
    }
  }
}
