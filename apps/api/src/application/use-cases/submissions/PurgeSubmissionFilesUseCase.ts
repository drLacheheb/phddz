import type { PurgeSubmissionFilesResponseDto } from 'contracts'

import { DomainError } from '../../../domain/errors/DomainError'
import type { IFileStorageGateway } from '../../ports/IFileStorageGateway'
import type { ISubmissionRepository } from '../../ports/ISubmissionRepository'
import { toAdminSubmissionItemDto } from './toAdminSubmissionItemDto'

export class PurgeSubmissionFilesUseCase {
  private readonly submissionRepository: ISubmissionRepository
  private readonly fileStorageGateway: IFileStorageGateway

  constructor(
    submissionRepository: ISubmissionRepository,
    fileStorageGateway: IFileStorageGateway
  ) {
    this.submissionRepository = submissionRepository
    this.fileStorageGateway = fileStorageGateway
  }

  async execute(submissionId: string): Promise<PurgeSubmissionFilesResponseDto> {
    const existing = await this.submissionRepository.findById(submissionId)
    if (!existing) {
      throw new DomainError('NOT_FOUND', 'Submission not found')
    }

    if (existing.files.length === 0) {
      return {
        purgedCount: 0,
        submission: toAdminSubmissionItemDto(existing)
      }
    }

    const updated = await this.submissionRepository.purgeFiles({
      id: existing.id,
      now: new Date()
    })
    if (!updated) {
      throw new DomainError('NOT_FOUND', 'Submission not found')
    }

    await Promise.all(
      existing.files.map((file) => this.fileStorageGateway.delete('inbox', file.storageKey))
    )

    return {
      purgedCount: existing.files.length,
      submission: toAdminSubmissionItemDto(updated)
    }
  }
}
