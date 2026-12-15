import type { AdminSubmissionItemDto } from 'contracts'

import { DomainError } from '../../../domain/errors/DomainError'
import type { ISubmissionRepository } from '../../ports/ISubmissionRepository'
import { toAdminSubmissionItemDto } from './toAdminSubmissionItemDto'

export class GetAdminSubmissionUseCase {
  private readonly submissionRepository: ISubmissionRepository

  constructor(submissionRepository: ISubmissionRepository) {
    this.submissionRepository = submissionRepository
  }

  async execute(id: string): Promise<AdminSubmissionItemDto> {
    const existing = await this.submissionRepository.findById(id)
    if (!existing) {
      throw new DomainError('NOT_FOUND', 'Submission not found')
    }
    return toAdminSubmissionItemDto(existing)
  }
}
