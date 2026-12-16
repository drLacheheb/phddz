import { getCoursePackDetailPath } from 'contracts'

import { buildCourseSheetDownloadFilename } from '../../../domain/courses/buildCourseSheetDownloadFilename'
import { DomainError } from '../../../domain/errors/DomainError'
import type { ICoursePackRepository } from '../../ports/ICoursePackRepository'
import type {
  FileByteRange,
  IFileStorageGateway,
  StoredFileStream
} from '../../ports/IFileStorageGateway'

export interface GetCourseSheetFileCommand {
  coursePackId: string
  sheetId: string
}

export interface CourseSheetFileResult {
  sizeBytes: number
  etag: string
  downloadFilename: string
  updatedAt: Date
  canonicalPath: string
  openStream: (range?: FileByteRange) => Promise<StoredFileStream | null>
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

    const fileStat = await this.fileStorageGateway.stat('published', sheet.storageKey)
    if (!fileStat) {
      throw new DomainError('NOT_FOUND', 'Stored PDF file could not be found')
    }

    return {
      sizeBytes: fileStat.sizeBytes,
      etag: fileStat.etag,
      downloadFilename: buildCourseSheetDownloadFilename({
        universityName: pack.universityName,
        semester: pack.semester,
        materialName: pack.materialName,
        category: sheet.category,
        title: sheet.title
      }),
      updatedAt: sheet.updatedAt,
      canonicalPath: getCoursePackDetailPath(pack),
      openStream: (range) =>
        this.fileStorageGateway.readStream('published', sheet.storageKey, range)
    }
  }
}
