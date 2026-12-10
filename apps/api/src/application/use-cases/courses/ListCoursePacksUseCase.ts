import type { CoursePackDto, CoursePackFilterInput } from 'contracts'

import type { ICoursePackRepository } from '../../ports/ICoursePackRepository'
import { toCoursePackDto } from './coursePackMapper'

export class ListCoursePacksUseCase {
  private readonly coursePackRepository: ICoursePackRepository

  constructor(coursePackRepository: ICoursePackRepository) {
    this.coursePackRepository = coursePackRepository
  }

  async execute(filters: CoursePackFilterInput = {}): Promise<CoursePackDto[]> {
    const records = await this.coursePackRepository.list(filters)
    return records.map(toCoursePackDto)
  }
}
