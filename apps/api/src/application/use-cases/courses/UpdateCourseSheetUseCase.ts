import { randomUUID } from 'node:crypto'

import type { CourseSheetDto } from 'contracts'

import { normalizeCourseSheetTitle } from '../../../domain/courses/courseSheetTitleValidation'
import { DomainError } from '../../../domain/errors/DomainError'
import { assertValidPdfUpload, type PdfUploadPayload } from '../../../domain/exams/pdfValidation'
import type {
  ICoursePackRepository,
  StoredCourseSheetRecord
} from '../../ports/ICoursePackRepository'
import type { IFileStorageGateway } from '../../ports/IFileStorageGateway'
import { toCourseSheetDto } from './coursePackMapper'

export interface UpdateCourseSheetCommand {
  coursePackId: string
  sheetId: string
  title?: string | undefined
  replacementFile?: PdfUploadPayload | undefined
}

interface NextSheetFileState {
  storageKey: string
  fileSizeBytes: number
  uploadedKey: string | null
}

async function resolveNextSheetFile(
  gateway: IFileStorageGateway,
  existing: StoredCourseSheetRecord,
  replacementFile: PdfUploadPayload | undefined
): Promise<NextSheetFileState> {
  if (!replacementFile) {
    return {
      storageKey: existing.storageKey,
      fileSizeBytes: existing.fileSizeBytes,
      uploadedKey: null
    }
  }

  assertValidPdfUpload(replacementFile)
  const stored = await gateway.save({
    bucket: 'published',
    storageKey: `course_sheet_${randomUUID()}.pdf`,
    content: replacementFile.bytes,
    contentType: 'application/pdf'
  })
  return {
    storageKey: stored.storageKey,
    fileSizeBytes: stored.sizeBytes,
    uploadedKey: stored.storageKey
  }
}

export class UpdateCourseSheetUseCase {
  private readonly coursePackRepository: ICoursePackRepository
  private readonly fileStorageGateway: IFileStorageGateway

  constructor(
    coursePackRepository: ICoursePackRepository,
    fileStorageGateway: IFileStorageGateway
  ) {
    this.coursePackRepository = coursePackRepository
    this.fileStorageGateway = fileStorageGateway
  }

  async execute(command: UpdateCourseSheetCommand): Promise<CourseSheetDto> {
    const pack = await this.coursePackRepository.findById(command.coursePackId)
    const existing = pack?.sheets.find((sheet) => sheet.id === command.sheetId)
    if (!pack || !existing) {
      throw new DomainError('NOT_FOUND', 'Course sheet not found')
    }

    const nextTitle =
      command.title === undefined ? existing.title : normalizeCourseSheetTitle(command.title)
    const nextFile = await resolveNextSheetFile(
      this.fileStorageGateway,
      existing,
      command.replacementFile
    )

    try {
      const updated = await this.coursePackRepository.updateSheet({
        id: existing.id,
        coursePackId: pack.id,
        title: nextTitle,
        storageKey: nextFile.storageKey,
        fileSizeBytes: nextFile.fileSizeBytes,
        now: new Date()
      })
      if (!updated) {
        throw new DomainError('NOT_FOUND', 'Course sheet not found')
      }
      if (nextFile.uploadedKey) {
        await this.fileStorageGateway.delete('published', existing.storageKey)
      }
      return toCourseSheetDto(pack, updated)
    } catch (error: unknown) {
      if (nextFile.uploadedKey) {
        await this.fileStorageGateway.delete('published', nextFile.uploadedKey)
      }
      throw error
    }
  }
}
