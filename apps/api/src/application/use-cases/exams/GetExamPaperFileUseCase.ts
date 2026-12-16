import { getExamDetailPath } from 'contracts'

import { DomainError } from '../../../domain/errors/DomainError'
import { buildExamDownloadFilename } from '../../../domain/exams/buildExamDownloadFilename'
import type { IExamPaperRepository } from '../../ports/IExamPaperRepository'
import type { IFileStorageGateway } from '../../ports/IFileStorageGateway'

export interface ExamPaperFileResult {
  bytes: Uint8Array
  downloadFilename: string
  updatedAt: Date
  canonicalPath: string
}

export class GetExamPaperFileUseCase {
  private readonly examPaperRepository: IExamPaperRepository
  private readonly fileStorageGateway: IFileStorageGateway

  constructor(examPaperRepository: IExamPaperRepository, fileStorageGateway: IFileStorageGateway) {
    this.examPaperRepository = examPaperRepository
    this.fileStorageGateway = fileStorageGateway
  }

  async execute(id: string): Promise<ExamPaperFileResult> {
    const record = await this.examPaperRepository.findById(id)
    if (!record) {
      throw new DomainError('NOT_FOUND', 'Exam paper not found')
    }

    const bytes = await this.fileStorageGateway.read('published', record.storageKey)
    if (!bytes) {
      throw new DomainError('NOT_FOUND', 'Exam PDF file is missing from storage')
    }

    return {
      bytes,
      downloadFilename: buildExamDownloadFilename({
        universityName: record.universityName,
        year: record.year,
        specialtyName: record.specialtyName,
        coeff: record.coeff,
        language: record.language
      }),
      updatedAt: record.updatedAt,
      canonicalPath: getExamDetailPath(record)
    }
  }
}
