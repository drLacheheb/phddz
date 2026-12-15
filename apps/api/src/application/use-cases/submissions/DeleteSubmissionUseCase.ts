import { DomainError } from '../../../domain/errors/DomainError'
import type { IFileStorageGateway } from '../../ports/IFileStorageGateway'
import type { ISubmissionRepository } from '../../ports/ISubmissionRepository'

export class DeleteSubmissionUseCase {
  private readonly submissionRepository: ISubmissionRepository
  private readonly fileStorageGateway: IFileStorageGateway

  constructor(
    submissionRepository: ISubmissionRepository,
    fileStorageGateway: IFileStorageGateway
  ) {
    this.submissionRepository = submissionRepository
    this.fileStorageGateway = fileStorageGateway
  }

  async execute(submissionId: string): Promise<void> {
    const existing = await this.submissionRepository.findById(submissionId)
    if (!existing) {
      throw new DomainError('NOT_FOUND', 'Submission not found')
    }

    await this.submissionRepository.delete(existing.id)
    await Promise.all(
      existing.files.map((file) => this.fileStorageGateway.delete('inbox', file.storageKey))
    )
  }
}
