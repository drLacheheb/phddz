import type { CoursePackFilterInput, PublicCoursePackListResponseDto } from 'contracts'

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
    if (!hasActiveFilters(filters)) {
      const allNonEmpty = (await this.coursePackRepository.list({})).filter(
        (pack) => pack.counts.total > 0
      )
      return {
        items: allNonEmpty.map(toCoursePackDto),
        facets: buildPublicCourseFacets(allNonEmpty)
      }
    }

    const [filtered, all] = await Promise.all([
      this.coursePackRepository.list(filters),
      this.coursePackRepository.list({})
    ])

    const nonEmptyFiltered = filtered.filter((pack) => pack.counts.total > 0)
    const nonEmptyAll = all.filter((pack) => pack.counts.total > 0)

    return {
      items: nonEmptyFiltered.map(toCoursePackDto),
      facets: buildPublicCourseFacets(nonEmptyAll)
    }
  }
}
