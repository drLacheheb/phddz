import type { CoursePackDetailDto, CourseTrack, DocumentLanguage, SemesterCode } from 'contracts'

import { assertValidAcademicYear } from '../../../domain/courses/academicYearValidation'
import { DomainError } from '../../../domain/errors/DomainError'
import type { ICategoryRepository } from '../../ports/ICategoryRepository'
import type { ICoursePackRepository } from '../../ports/ICoursePackRepository'
import { toCoursePackDetailDto } from './coursePackMapper'
import { assertValidCoursePackCategories } from './validateCoursePackReferences'

export interface UpdateCoursePackCommand {
  id: string
  universityId: string
  materialId: string
  semester: SemesterCode
  academicYear: string
  language: DocumentLanguage
  track: CourseTrack | null
}

export class UpdateCoursePackUseCase {
  private readonly coursePackRepository: ICoursePackRepository
  private readonly categoryRepository: ICategoryRepository

  constructor(
    coursePackRepository: ICoursePackRepository,
    categoryRepository: ICategoryRepository
  ) {
    this.coursePackRepository = coursePackRepository
    this.categoryRepository = categoryRepository
  }

  async execute(command: UpdateCoursePackCommand): Promise<CoursePackDetailDto> {
    const existing = await this.coursePackRepository.findById(command.id)
    if (!existing) {
      throw new DomainError('NOT_FOUND', 'Course pack not found')
    }

    const academicYear = command.academicYear.trim()
    assertValidAcademicYear(academicYear)
    await assertValidCoursePackCategories(this.categoryRepository, command)

    const updated = await this.coursePackRepository.update({
      id: existing.id,
      universityId: command.universityId,
      materialId: command.materialId,
      semester: command.semester,
      academicYear,
      language: command.language,
      track: command.track,
      now: new Date()
    })

    if (!updated) {
      throw new DomainError('NOT_FOUND', 'Course pack not found')
    }

    return toCoursePackDetailDto(updated)
  }
}
