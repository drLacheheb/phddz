import { DomainError } from '../../../domain/errors/DomainError'
import type { ICoursePackRepository } from '../../ports/ICoursePackRepository'
import type { IFileStorageGateway } from '../../ports/IFileStorageGateway'

export interface DeleteCourseSheetCommand {
  coursePackId: string
  sheetId: string
}

export class DeleteCourseSheetUseCase {
  private readonly coursePackRepository: ICoursePackRepository
  private readonly fileStorageGateway: IFileStorageGateway

  constructor(
    coursePackRepository: ICoursePackRepository,
    fileStorageGateway: IFileStorageGateway
  ) {
    this.coursePackRepository = coursePackRepository
    this.fileStorageGateway = fileStorageGateway
  }

  async execute(command: DeleteCourseSheetCommand): Promise<void> {
    const pack = await this.coursePackRepository.findById(command.coursePackId)
    const existing = pack?.sheets.find((sheet) => sheet.id === command.sheetId)
    if (!pack || !existing) {
      throw new DomainError('NOT_FOUND', 'Course sheet not found')
    }

    await this.coursePackRepository.deleteSheet(pack.id, existing.id)
    await this.fileStorageGateway.delete('published', existing.storageKey)
  }
}
