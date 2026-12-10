import type { CoursePackDetailDto } from 'contracts'

import { DomainError } from '../../../domain/errors/DomainError'
import type { ICoursePackRepository } from '../../ports/ICoursePackRepository'
import { toCoursePackDetailDto } from './coursePackMapper'

export class GetPublicCoursePackUseCase {
  private readonly coursePackRepository: ICoursePackRepository

  constructor(coursePackRepository: ICoursePackRepository) {
    this.coursePackRepository = coursePackRepository
  }

  async execute(id: string): Promise<CoursePackDetailDto> {
    const record = await this.coursePackRepository.findById(id)
    if (!record || record.counts.total === 0) {
      throw new DomainError('NOT_FOUND', 'Course pack not found')
    }
    return toCoursePackDetailDto(record)
  }
}
