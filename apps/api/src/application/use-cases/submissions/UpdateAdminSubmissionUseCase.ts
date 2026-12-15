import type { AdminSubmissionItemDto, SubmissionStatus } from 'contracts'

import { DomainError } from '../../../domain/errors/DomainError'
import {
  assertValidSubmissionStatus,
  normalizeAdminNote
} from '../../../domain/submissions/submissionTriageValidation'
import type { ISubmissionRepository } from '../../ports/ISubmissionRepository'
import { toAdminSubmissionItemDto } from './toAdminSubmissionItemDto'

export interface UpdateAdminSubmissionCommand {
  id: string
  status?: SubmissionStatus | undefined
  adminNote?: string | null | undefined
}

export class UpdateAdminSubmissionUseCase {
  private readonly submissionRepository: ISubmissionRepository

  constructor(submissionRepository: ISubmissionRepository) {
    this.submissionRepository = submissionRepository
  }

  async execute(command: UpdateAdminSubmissionCommand): Promise<AdminSubmissionItemDto> {
    if (command.status === undefined && command.adminNote === undefined) {
      throw new DomainError('VALIDATION', 'Provide a status or internal curator note to update')
    }

    if (command.status !== undefined) {
      assertValidSubmissionStatus(command.status)
    }
    const normalizedNote =
      command.adminNote !== undefined ? normalizeAdminNote(command.adminNote) : undefined

    const updated = await this.submissionRepository.updateTriage({
      id: command.id,
      status: command.status,
      adminNote: normalizedNote,
      now: new Date()
    })

    if (!updated) {
      throw new DomainError('NOT_FOUND', 'Submission not found')
    }
    return toAdminSubmissionItemDto(updated)
  }
}
