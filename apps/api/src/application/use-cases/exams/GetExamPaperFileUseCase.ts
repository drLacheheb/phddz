import { getExamDetailPath } from 'contracts'

import { DomainError } from '../../../domain/errors/DomainError'
import { buildExamDownloadFilename } from '../../../domain/exams/buildExamDownloadFilename'
import type { IExamPaperRepository } from '../../ports/IExamPaperRepository'
import type {
  FileByteRange,
  IFileStorageGateway,
  StoredFileStream
} from '../../ports/IFileStorageGateway'

export interface ExamPaperFileResult {
  sizeBytes: number
  etag: string
  downloadFilename: string
  updatedAt: Date
  canonicalPath: string
  openStream: (range?: FileByteRange) => Promise<StoredFileStream | null>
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

    const fileStat = await this.fileStorageGateway.stat('published', record.storageKey)
    if (!fileStat) {
      throw new DomainError('NOT_FOUND', 'Exam PDF file is missing from storage')
    }

    return {
      sizeBytes: fileStat.sizeBytes,
      etag: fileStat.etag,
      downloadFilename: buildExamDownloadFilename({
        universityName: record.universityName,
        year: record.year,
        specialtyName: record.specialtyName,
        coeff: record.coeff,
        language: record.language
      }),
      updatedAt: record.updatedAt,
      canonicalPath: getExamDetailPath(record),
      openStream: (range) =>
        this.fileStorageGateway.readStream('published', record.storageKey, range)
    }
  }
}
