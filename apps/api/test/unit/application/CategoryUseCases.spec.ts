import { beforeEach, describe, expect, it } from 'vitest'

import { CreateCategoryItemUseCase } from '../../../src/application/use-cases/categories/CreateCategoryItemUseCase'
import { DeleteCategoryItemUseCase } from '../../../src/application/use-cases/categories/DeleteCategoryItemUseCase'
import { ListCategoriesUseCase } from '../../../src/application/use-cases/categories/ListCategoriesUseCase'
import { RenameCategoryItemUseCase } from '../../../src/application/use-cases/categories/RenameCategoryItemUseCase'
import { DomainError } from '../../../src/domain/errors/DomainError'
import { FakeCategoryRepository } from '../../mocks/FakeCategoryRepository'

describe('Category use cases (US-1.2)', () => {
  let repository: FakeCategoryRepository
  let listCatalog: ListCategoriesUseCase
  let createItem: CreateCategoryItemUseCase
  let renameItem: RenameCategoryItemUseCase
  let deleteItem: DeleteCategoryItemUseCase

  beforeEach(() => {
    repository = new FakeCategoryRepository()
    listCatalog = new ListCategoriesUseCase(repository)
    createItem = new CreateCategoryItemUseCase(repository)
    renameItem = new RenameCategoryItemUseCase(repository)
    deleteItem = new DeleteCategoryItemUseCase(repository)
  })

  it('creates canonical universities, materials, and specialties cleanly', async () => {
    await createItem.execute({ kind: 'universities', name: '  USTHB  ' })
    await createItem.execute({ kind: 'materials', name: 'Algorithms   &   Complexity' })
    await createItem.execute({ kind: 'specialties', name: 'Artificial Intelligence' })

    const catalog = await listCatalog.execute()
    expect(catalog.universities.map((item) => item.name)).toEqual(['USTHB'])
    expect(catalog.materials.map((item) => item.name)).toEqual(['Algorithms & Complexity'])
    expect(catalog.specialties.map((item) => item.name)).toEqual(['Artificial Intelligence'])
  })

  it('rejects duplicate names ignoring letter case and extra spaces', async () => {
    await createItem.execute({ kind: 'universities', name: 'USTHB' })

    await expect(createItem.execute({ kind: 'universities', name: '  usthb ' })).rejects.toThrow(
      DomainError
    )
  })

  it('renames a canonical entry while guarding against collisions', async () => {
    const usthb = await createItem.execute({ kind: 'universities', name: 'USTHB' })
    await createItem.execute({ kind: 'universities', name: 'ESI Algiers' })

    const renamed = await renameItem.execute({
      kind: 'universities',
      id: usthb.id,
      name: 'USTHB Algiers'
    })
    expect(renamed.name).toBe('USTHB Algiers')

    await expect(
      renameItem.execute({
        kind: 'universities',
        id: usthb.id,
        name: 'esi algiers'
      })
    ).rejects.toThrow(DomainError)
  })

  it('blocks deletion when a category item is referenced by published papers', async () => {
    const material = await createItem.execute({ kind: 'materials', name: 'Machine Learning' })
    repository.setLinkedPapersCount('materials', material.id, 3)

    await expect(deleteItem.execute({ kind: 'materials', id: material.id })).rejects.toThrow(
      /Cannot delete "Machine Learning" while linked to 3 published paper/
    )

    repository.setLinkedPapersCount('materials', material.id, 0)
    await deleteItem.execute({ kind: 'materials', id: material.id })
    const catalog = await listCatalog.execute()
    expect(catalog.materials).toHaveLength(0)
  })
})
