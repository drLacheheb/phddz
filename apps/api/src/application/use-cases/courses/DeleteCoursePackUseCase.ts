import { DomainError } from '../../../domain/errors/DomainError'
import type { ICoursePackRepository } from '../../ports/ICoursePackRepository'
import type { IFileStorageGateway } from '../../ports/IFileStorageGateway'

export class DeleteCoursePackUseCase {
  private readonly coursePackRepository: ICoursePackRepository
  private readonly fileStorageGateway: IFileStorageGateway

  constructor(
    coursePackRepository: ICoursePackRepository,
    fileStorageGateway: IFileStorageGateway
  ) {
    this.coursePackRepository = coursePackRepository
    this.fileStorageGateway = fileStorageGateway
  }

  async execute(id: string): Promise<void> {
    const existing = await this.coursePackRepository.findById(id)
    if (!existing) {
      throw new DomainError('NOT_FOUND', 'Course pack not found')
    }

    await this.coursePackRepository.delete(existing.id)
    await Promise.all(
      existing.sheets.map((sheet) => this.fileStorageGateway.delete('published', sheet.storageKey))
    )
  }
}
