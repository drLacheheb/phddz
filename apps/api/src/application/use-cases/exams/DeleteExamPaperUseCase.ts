import { DomainError } from '../../../domain/errors/DomainError'
import type { IExamPaperRepository } from '../../ports/IExamPaperRepository'
import type { IFileStorageGateway } from '../../ports/IFileStorageGateway'

export class DeleteExamPaperUseCase {
  private readonly examPaperRepository: IExamPaperRepository
  private readonly fileStorageGateway: IFileStorageGateway

  constructor(examPaperRepository: IExamPaperRepository, fileStorageGateway: IFileStorageGateway) {
    this.examPaperRepository = examPaperRepository
    this.fileStorageGateway = fileStorageGateway
  }

  async execute(id: string): Promise<void> {
    const existing = await this.examPaperRepository.findById(id)
    if (!existing) {
      throw new DomainError('NOT_FOUND', 'Exam paper not found')
    }

    await this.examPaperRepository.delete(existing.id)
    await this.fileStorageGateway.delete('published', existing.storageKey)
  }
}
