import type { CategoryKind } from 'contracts'

import { DomainError } from '../../../domain/errors/DomainError'
import type { ICategoryRepository } from '../../ports/ICategoryRepository'

export interface DeleteCategoryItemCommand {
  kind: CategoryKind
  id: string
}

export class DeleteCategoryItemUseCase {
  private readonly categoryRepository: ICategoryRepository

  constructor(categoryRepository: ICategoryRepository) {
    this.categoryRepository = categoryRepository
  }

  async execute(command: DeleteCategoryItemCommand): Promise<void> {
    const current = await this.categoryRepository.findById(command.kind, command.id)

    if (!current) {
      throw new DomainError('NOT_FOUND', 'Category item not found')
    }

    if (current.linkedPapersCount > 0) {
      throw new DomainError(
        'CONFLICT',
        `Cannot delete "${current.name}" while linked to ${String(current.linkedPapersCount)} published paper(s)`
      )
    }

    await this.categoryRepository.delete(command.kind, current.id)
  }
}
