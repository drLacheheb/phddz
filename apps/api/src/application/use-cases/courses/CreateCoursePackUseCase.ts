import type { CoursePackDetailDto, CourseTrack, DocumentLanguage, SemesterCode } from 'contracts'

import { assertValidAcademicYear } from '../../../domain/courses/academicYearValidation'
import { generatePublicShortId } from '../../../domain/shared/generatePublicShortId'
import type { ICategoryRepository } from '../../ports/ICategoryRepository'
import type { ICoursePackRepository } from '../../ports/ICoursePackRepository'
import { toCoursePackDetailDto } from './coursePackMapper'
import { assertValidCoursePackCategories } from './validateCoursePackReferences'

export interface CreateCoursePackCommand {
  universityId: string
  materialId: string
  semester: SemesterCode
  academicYear: string
  language: DocumentLanguage
  track: CourseTrack | null
}

export class CreateCoursePackUseCase {
  private readonly coursePackRepository: ICoursePackRepository
  private readonly categoryRepository: ICategoryRepository

  constructor(
    coursePackRepository: ICoursePackRepository,
    categoryRepository: ICategoryRepository
  ) {
    this.coursePackRepository = coursePackRepository
    this.categoryRepository = categoryRepository
  }

  async execute(command: CreateCoursePackCommand): Promise<CoursePackDetailDto> {
    const academicYear = command.academicYear.trim()
    assertValidAcademicYear(academicYear)
    await assertValidCoursePackCategories(this.categoryRepository, command)

    const created = await this.coursePackRepository.create({
      id: generatePublicShortId(),
      universityId: command.universityId,
      materialId: command.materialId,
      semester: command.semester,
      academicYear,
      language: command.language,
      track: command.track,
      now: new Date()
    })

    return toCoursePackDetailDto(created)
  }
}
