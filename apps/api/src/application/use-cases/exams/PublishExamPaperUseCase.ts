import type { DocumentLanguage, ExamCoefficient, ExamPaperDto } from 'contracts'

import { assertValidExamYear } from '../../../domain/exams/examYearValidation'
import { assertValidPdfUpload, type PdfUploadPayload } from '../../../domain/exams/pdfValidation'
import { generatePublicShortId } from '../../../domain/shared/generatePublicShortId'
import type { ICategoryRepository } from '../../ports/ICategoryRepository'
import type { IExamPaperRepository } from '../../ports/IExamPaperRepository'
import type { IFileStorageGateway } from '../../ports/IFileStorageGateway'
import { toExamPaperDto } from './examPaperMapper'
import { assertValidExamCategories } from './validateExamReferences'

export interface PublishExamPaperCommand {
  universityId: string
  specialtyId: string
  year: number
  coeff: ExamCoefficient
  language: DocumentLanguage
  materialIds: string[]
  file: PdfUploadPayload
}

export class PublishExamPaperUseCase {
  private readonly examPaperRepository: IExamPaperRepository
  private readonly categoryRepository: ICategoryRepository
  private readonly fileStorageGateway: IFileStorageGateway

  constructor(
    examPaperRepository: IExamPaperRepository,
    categoryRepository: ICategoryRepository,
    fileStorageGateway: IFileStorageGateway
  ) {
    this.examPaperRepository = examPaperRepository
    this.categoryRepository = categoryRepository
    this.fileStorageGateway = fileStorageGateway
  }

  async execute(command: PublishExamPaperCommand): Promise<ExamPaperDto> {
    assertValidExamYear(command.year)
    assertValidPdfUpload(command.file)
    const materialIds = await assertValidExamCategories(this.categoryRepository, command)

    const id = generatePublicShortId()
    const storageKey = `exam_${id}.pdf`
    const stored = await this.fileStorageGateway.save({
      bucket: 'published',
      storageKey,
      content: command.file.bytes,
      contentType: 'application/pdf'
    })

    try {
      const created = await this.examPaperRepository.create({
        id,
        universityId: command.universityId,
        specialtyId: command.specialtyId,
        year: command.year,
        coeff: command.coeff,
        language: command.language,
        materialIds,
        storageKey: stored.storageKey,
        fileSizeBytes: stored.sizeBytes,
        now: new Date()
      })
      return toExamPaperDto(created)
    } catch (error: unknown) {
      await this.fileStorageGateway.delete('published', stored.storageKey)
      throw error
    }
  }
}
