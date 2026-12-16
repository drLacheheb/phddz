import { DomainError } from '../../../domain/errors/DomainError'
import { buildSafeDownloadFilename } from '../../../domain/submissions/submissionTriageValidation'
import type {
  FileByteRange,
  IFileStorageGateway,
  StoredFileStream
} from '../../ports/IFileStorageGateway'
import type { ISubmissionRepository } from '../../ports/ISubmissionRepository'

export interface GetSubmissionFileCommand {
  submissionId: string
  fileId: string
}

export interface SubmissionFileDownloadResult {
  sizeBytes: number
  mimeType: string
  downloadFilename: string
  openStream: (range?: FileByteRange) => Promise<StoredFileStream | null>
}

export class GetSubmissionFileUseCase {
  private readonly submissionRepository: ISubmissionRepository
  private readonly fileStorageGateway: IFileStorageGateway

  constructor(
    submissionRepository: ISubmissionRepository,
    fileStorageGateway: IFileStorageGateway
  ) {
    this.submissionRepository = submissionRepository
    this.fileStorageGateway = fileStorageGateway
  }

  async execute(command: GetSubmissionFileCommand): Promise<SubmissionFileDownloadResult> {
    const submission = await this.submissionRepository.findById(command.submissionId)
    if (!submission) {
      throw new DomainError('NOT_FOUND', 'Submission not found')
    }

    const file = submission.files.find((item) => item.id === command.fileId)
    if (!file) {
      throw new DomainError('NOT_FOUND', 'Submission file not found')
    }

    const fileStat = await this.fileStorageGateway.stat('inbox', file.storageKey)
    if (!fileStat) {
      throw new DomainError('NOT_FOUND', 'Submission file is no longer in inbox storage')
    }

    return {
      sizeBytes: fileStat.sizeBytes,
      mimeType: file.mimeType,
      downloadFilename: buildSafeDownloadFilename(file.originalFilename),
      openStream: (range) => this.fileStorageGateway.readStream('inbox', file.storageKey, range)
    }
  }
}
