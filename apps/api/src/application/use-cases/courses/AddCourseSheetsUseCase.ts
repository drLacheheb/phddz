import type { CourseSheetCategory, CourseSheetDto } from 'contracts'

import {
  deriveDefaultSheetTitle,
  normalizeCourseSheetTitle
} from '../../../domain/courses/courseSheetTitleValidation'
import { DomainError } from '../../../domain/errors/DomainError'
import { assertValidPdfUpload, type PdfUploadPayload } from '../../../domain/exams/pdfValidation'
import { generatePublicShortId } from '../../../domain/shared/generatePublicShortId'
import type {
  CreateCourseSheetRecordInput,
  ICoursePackRepository
} from '../../ports/ICoursePackRepository'
import type { IFileStorageGateway } from '../../ports/IFileStorageGateway'
import { toCourseSheetDto } from './coursePackMapper'

export interface CourseSheetUploadItem {
  title?: string | undefined
  file: PdfUploadPayload
}

export interface AddCourseSheetsCommand {
  coursePackId: string
  category: CourseSheetCategory
  items: CourseSheetUploadItem[]
}

interface PreparedSheetUpload {
  id: string
  title: string
  storageKey: string
  bytes: Uint8Array
}

function prepareSheetUploads(items: CourseSheetUploadItem[]): PreparedSheetUpload[] {
  if (items.length === 0) {
    throw new DomainError('VALIDATION', 'Attach at least one PDF file to upload')
  }

  return items.map((item) => {
    assertValidPdfUpload(item.file)
    const rawTitle = item.title?.trim()
    const title = normalizeCourseSheetTitle(
      rawTitle && rawTitle.length > 0 ? rawTitle : deriveDefaultSheetTitle(item.file.fileName)
    )
    const id = generatePublicShortId()
    return {
      id,
      title,
      storageKey: `course_sheet_${id}.pdf`,
      bytes: item.file.bytes
    }
  })
}

async function cleanupStoredFiles(gateway: IFileStorageGateway, keys: string[]): Promise<void> {
  await Promise.all(keys.map((key) => gateway.delete('published', key)))
}

export class AddCourseSheetsUseCase {
  private readonly coursePackRepository: ICoursePackRepository
  private readonly fileStorageGateway: IFileStorageGateway

  constructor(
    coursePackRepository: ICoursePackRepository,
    fileStorageGateway: IFileStorageGateway
  ) {
    this.coursePackRepository = coursePackRepository
    this.fileStorageGateway = fileStorageGateway
  }

  async execute(command: AddCourseSheetsCommand): Promise<CourseSheetDto[]> {
    const pack = await this.coursePackRepository.findById(command.coursePackId)
    if (!pack) {
      throw new DomainError('NOT_FOUND', 'Course pack not found')
    }

    const prepared = prepareSheetUploads(command.items)
    const startOrder = pack.sheets.filter((sheet) => sheet.category === command.category).length
    const now = new Date()
    const savedKeys: string[] = []

    try {
      const records: CreateCourseSheetRecordInput[] = []
      for (const [index, upload] of prepared.entries()) {
        const stored = await this.fileStorageGateway.save({
          bucket: 'published',
          storageKey: upload.storageKey,
          content: upload.bytes,
          contentType: 'application/pdf'
        })
        savedKeys.push(stored.storageKey)
        records.push({
          id: upload.id,
          coursePackId: pack.id,
          category: command.category,
          title: upload.title,
          displayOrder: startOrder + index,
          storageKey: stored.storageKey,
          fileSizeBytes: stored.sizeBytes,
          now
        })
      }

      const created = await this.coursePackRepository.addSheets(pack.id, records)
      return created.map((sheet) => toCourseSheetDto(pack, sheet))
    } catch (error: unknown) {
      await cleanupStoredFiles(this.fileStorageGateway, savedKeys)
      throw error
    }
  }
}
