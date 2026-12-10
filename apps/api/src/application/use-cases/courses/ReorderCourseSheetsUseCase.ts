import type { CourseSheetCategory, CourseSheetDto } from 'contracts'

import { DomainError } from '../../../domain/errors/DomainError'
import type { ICoursePackRepository } from '../../ports/ICoursePackRepository'
import { toCourseSheetDto } from './coursePackMapper'

export interface ReorderCourseSheetsCommand {
  coursePackId: string
  category: CourseSheetCategory
  sheetIds: string[]
}

function assertExactSheetPermutation(existingIds: string[], requestedIds: string[]): void {
  const uniqueRequested = new Set(requestedIds)
  if (
    requestedIds.length !== existingIds.length ||
    uniqueRequested.size !== existingIds.length ||
    existingIds.some((id) => !uniqueRequested.has(id))
  ) {
    throw new DomainError(
      'VALIDATION',
      'Sheet order must include every sheet in this category exactly once'
    )
  }
}

export class ReorderCourseSheetsUseCase {
  private readonly coursePackRepository: ICoursePackRepository

  constructor(coursePackRepository: ICoursePackRepository) {
    this.coursePackRepository = coursePackRepository
  }

  async execute(command: ReorderCourseSheetsCommand): Promise<CourseSheetDto[]> {
    const pack = await this.coursePackRepository.findById(command.coursePackId)
    if (!pack) {
      throw new DomainError('NOT_FOUND', 'Course pack not found')
    }

    const existingIds = pack.sheets
      .filter((sheet) => sheet.category === command.category)
      .map((sheet) => sheet.id)

    assertExactSheetPermutation(existingIds, command.sheetIds)

    const reordered = await this.coursePackRepository.reorderSheets({
      coursePackId: pack.id,
      category: command.category,
      sheetIds: command.sheetIds,
      now: new Date()
    })

    return reordered.map((sheet) => toCourseSheetDto(pack, sheet))
  }
}
