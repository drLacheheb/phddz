import { randomUUID } from 'node:crypto'

import type { DocumentLanguage, ExamCoefficient, ExamPaperDto } from 'contracts'

import { DomainError } from '../../../domain/errors/DomainError'
import { assertValidExamYear } from '../../../domain/exams/examYearValidation'
import { assertValidPdfUpload, type PdfUploadPayload } from '../../../domain/exams/pdfValidation'
import type { ICategoryRepository } from '../../ports/ICategoryRepository'
import type { IExamPaperRepository } from '../../ports/IExamPaperRepository'
import type { IFileStorageGateway } from '../../ports/IFileStorageGateway'
import { toExamPaperDto } from './examPaperMapper'
import { assertValidExamCategories } from './validateExamReferences'

export interface UpdateExamPaperCommand {
  id: string
  universityId: string
  specialtyId: string
  year: number
  coeff: ExamCoefficient
  language: DocumentLanguage
  materialIds: string[]
  replacementFile?: PdfUploadPayload | undefined
}

export class UpdateExamPaperUseCase {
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

  private async saveReplacementIfProvided(
    examId: string,
    replacementFile: PdfUploadPayload | undefined
  ): Promise<{ storageKey: string; sizeBytes: number } | null> {
    if (!replacementFile) {
      return null
    }
    assertValidPdfUpload(replacementFile)
    const nextKey = `exam_${examId}_${randomUUID().slice(0, 8)}.pdf`
    const saved = await this.fileStorageGateway.save({
      bucket: 'published',
      storageKey: nextKey,
      content: replacementFile.bytes,
      contentType: 'application/pdf'
    })
    return { storageKey: saved.storageKey, sizeBytes: saved.sizeBytes }
  }

  async execute(command: UpdateExamPaperCommand): Promise<ExamPaperDto> {
    assertValidExamYear(command.year)
    const existing = await this.examPaperRepository.findById(command.id)
    if (!existing) {
      throw new DomainError('NOT_FOUND', 'Exam paper not found')
    }

    const materialIds = await assertValidExamCategories(this.categoryRepository, command)
    const replacement = await this.saveReplacementIfProvided(existing.id, command.replacementFile)

    try {
      const updated = await this.examPaperRepository.update({
        id: existing.id,
        universityId: command.universityId,
        specialtyId: command.specialtyId,
        year: command.year,
        coeff: command.coeff,
        language: command.language,
        materialIds,
        storageKey: replacement?.storageKey ?? existing.storageKey,
        fileSizeBytes: replacement?.sizeBytes ?? existing.fileSizeBytes,
        now: new Date()
      })

      if (!updated) {
        throw new DomainError('NOT_FOUND', 'Exam paper not found')
      }

      if (replacement) {
        await this.fileStorageGateway.delete('published', existing.storageKey)
      }

      return toExamPaperDto(updated)
    } catch (error: unknown) {
      if (replacement) {
        await this.fileStorageGateway.delete('published', replacement.storageKey)
      }
      throw error
    }
  }
}
