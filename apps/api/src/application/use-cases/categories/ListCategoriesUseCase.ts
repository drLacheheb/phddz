import type { CategoryCatalogDto } from 'contracts'

import type { ICategoryRepository } from '../../ports/ICategoryRepository'

export class ListCategoriesUseCase {
  private readonly categoryRepository: ICategoryRepository

  constructor(categoryRepository: ICategoryRepository) {
    this.categoryRepository = categoryRepository
  }

  execute(): Promise<CategoryCatalogDto> {
    return this.categoryRepository.listCatalog()
  }
}
