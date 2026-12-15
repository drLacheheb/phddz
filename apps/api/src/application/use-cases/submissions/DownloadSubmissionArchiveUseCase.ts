import { DomainError } from '../../../domain/errors/DomainError'
import { buildZipArchive, type ZipArchiveEntry } from '../../../domain/submissions/buildZipArchive'
import { buildSubmissionArchiveFilename } from '../../../domain/submissions/submissionTriageValidation'
import type { IFileStorageGateway } from '../../ports/IFileStorageGateway'
import type { ISubmissionRepository } from '../../ports/ISubmissionRepository'

export interface SubmissionArchiveDownloadResult {
  bytes: Uint8Array
  downloadFilename: string
}

export class DownloadSubmissionArchiveUseCase {
  private readonly submissionRepository: ISubmissionRepository
  private readonly fileStorageGateway: IFileStorageGateway

  constructor(
    submissionRepository: ISubmissionRepository,
    fileStorageGateway: IFileStorageGateway
  ) {
    this.submissionRepository = submissionRepository
    this.fileStorageGateway = fileStorageGateway
  }

  async execute(submissionId: string): Promise<SubmissionArchiveDownloadResult> {
    const submission = await this.submissionRepository.findById(submissionId)
    if (!submission) {
      throw new DomainError('NOT_FOUND', 'Submission not found')
    }
    if (submission.files.length === 0) {
      throw new DomainError('NOT_FOUND', 'No raw files are attached to this submission')
    }

    const entries: ZipArchiveEntry[] = []
    for (const file of submission.files) {
      const bytes = await this.fileStorageGateway.read('inbox', file.storageKey)
      if (!bytes) {
        throw new DomainError('NOT_FOUND', 'One or more raw files are missing from inbox storage')
      }
      entries.push({ filename: file.originalFilename, bytes })
    }

    return {
      bytes: buildZipArchive(entries),
      downloadFilename: buildSubmissionArchiveFilename(submission.id, submission.contributorName)
    }
  }
}
