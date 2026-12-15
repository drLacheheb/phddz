import type { CategoryItemDto, CategoryKind } from 'contracts'

import {
  cleanCategoryName,
  normalizeCategoryAliases,
  normalizeCategoryKey
} from '../../../domain/categories/normalizeCategoryName'
import { DomainError } from '../../../domain/errors/DomainError'
import type { ICategoryRepository } from '../../ports/ICategoryRepository'

export interface RenameCategoryItemCommand {
  kind: CategoryKind
  id: string
  name: string
  aliases?: string[] | undefined
}

export class RenameCategoryItemUseCase {
  private readonly categoryRepository: ICategoryRepository

  constructor(categoryRepository: ICategoryRepository) {
    this.categoryRepository = categoryRepository
  }

  async execute(command: RenameCategoryItemCommand): Promise<CategoryItemDto> {
    const current = await this.categoryRepository.findById(command.kind, command.id)

    if (!current) {
      throw new DomainError('NOT_FOUND', 'Category item not found')
    }

    const name = cleanCategoryName(command.name)
    const normalizedName = normalizeCategoryKey(name)
    const aliases = normalizeCategoryAliases(command.aliases ?? current.aliases, name)
    const duplicate = await this.categoryRepository.findByNormalizedName(
      command.kind,
      normalizedName
    )

    if (duplicate && duplicate.id !== current.id) {
      throw new DomainError('CONFLICT', `"${duplicate.name}" already exists`)
    }

    const updated = await this.categoryRepository.rename(command.kind, {
      id: current.id,
      name,
      normalizedName,
      aliases,
      now: new Date()
    })

    if (!updated) {
      throw new DomainError('NOT_FOUND', 'Category item not found')
    }

    return updated
  }
}
