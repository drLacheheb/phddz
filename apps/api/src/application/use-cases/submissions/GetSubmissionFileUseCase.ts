import { DomainError } from '../../../domain/errors/DomainError'
import { buildSafeDownloadFilename } from '../../../domain/submissions/submissionTriageValidation'
import type { IFileStorageGateway } from '../../ports/IFileStorageGateway'
import type { ISubmissionRepository } from '../../ports/ISubmissionRepository'

export interface GetSubmissionFileCommand {
  submissionId: string
  fileId: string
}

export interface SubmissionFileDownloadResult {
  bytes: Uint8Array
  mimeType: string
  downloadFilename: string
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

    const bytes = await this.fileStorageGateway.read('inbox', file.storageKey)
    if (!bytes) {
      throw new DomainError('NOT_FOUND', 'Submission file is no longer in inbox storage')
    }

    return {
      bytes,
      mimeType: file.mimeType,
      downloadFilename: buildSafeDownloadFilename(file.originalFilename)
    }
  }
}
