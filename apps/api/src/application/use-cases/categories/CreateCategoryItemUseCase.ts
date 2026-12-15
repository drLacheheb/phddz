import { randomUUID } from 'node:crypto'

import type { CategoryItemDto, CategoryKind } from 'contracts'

import {
  cleanCategoryName,
  normalizeCategoryAliases,
  normalizeCategoryKey
} from '../../../domain/categories/normalizeCategoryName'
import { DomainError } from '../../../domain/errors/DomainError'
import type { ICategoryRepository } from '../../ports/ICategoryRepository'

export interface CreateCategoryItemCommand {
  kind: CategoryKind
  name: string
  aliases?: string[] | undefined
}

export class CreateCategoryItemUseCase {
  private readonly categoryRepository: ICategoryRepository

  constructor(categoryRepository: ICategoryRepository) {
    this.categoryRepository = categoryRepository
  }

  async execute(command: CreateCategoryItemCommand): Promise<CategoryItemDto> {
    const name = cleanCategoryName(command.name)
    const normalizedName = normalizeCategoryKey(name)
    const aliases = normalizeCategoryAliases(command.aliases, name)

    const duplicate = await this.categoryRepository.findByNormalizedName(
      command.kind,
      normalizedName
    )

    if (duplicate) {
      throw new DomainError('CONFLICT', `"${duplicate.name}" already exists`)
    }

    return this.categoryRepository.create(command.kind, {
      id: randomUUID(),
      name,
      normalizedName,
      aliases,
      now: new Date()
    })
  }
}
