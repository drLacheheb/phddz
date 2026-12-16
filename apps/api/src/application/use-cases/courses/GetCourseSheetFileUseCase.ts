import { getCoursePackDetailPath } from 'contracts'

import { buildCourseSheetDownloadFilename } from '../../../domain/courses/buildCourseSheetDownloadFilename'
import { DomainError } from '../../../domain/errors/DomainError'
import type { ICoursePackRepository } from '../../ports/ICoursePackRepository'
import type { IFileStorageGateway } from '../../ports/IFileStorageGateway'

export interface GetCourseSheetFileCommand {
  coursePackId: string
  sheetId: string
}

export interface CourseSheetFileResult {
  bytes: Uint8Array
  downloadFilename: string
  updatedAt: Date
  canonicalPath: string
}

export class GetCourseSheetFileUseCase {
  private readonly coursePackRepository: ICoursePackRepository
  private readonly fileStorageGateway: IFileStorageGateway

  constructor(
    coursePackRepository: ICoursePackRepository,
    fileStorageGateway: IFileStorageGateway
  ) {
    this.coursePackRepository = coursePackRepository
    this.fileStorageGateway = fileStorageGateway
  }

  async execute(command: GetCourseSheetFileCommand): Promise<CourseSheetFileResult> {
    const pack = await this.coursePackRepository.findById(command.coursePackId)
    const sheet = pack?.sheets.find((item) => item.id === command.sheetId)
    if (!pack || !sheet) {
      throw new DomainError('NOT_FOUND', 'Course sheet not found')
    }

    const bytes = await this.fileStorageGateway.read('published', sheet.storageKey)
    if (!bytes) {
      throw new DomainError('NOT_FOUND', 'Stored PDF file could not be found')
    }

    return {
      bytes,
      downloadFilename: buildCourseSheetDownloadFilename({
        universityName: pack.universityName,
        semester: pack.semester,
        materialName: pack.materialName,
        category: sheet.category,
        title: sheet.title
      }),
      updatedAt: sheet.updatedAt,
      canonicalPath: getCoursePackDetailPath(pack)
    }
  }
}
