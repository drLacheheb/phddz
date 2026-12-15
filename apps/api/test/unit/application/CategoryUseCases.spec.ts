import { describe, expect, it } from 'vitest'

import {
  CreateCategoryItemUseCase,
  DeleteCategoryItemUseCase,
  ListCategoriesUseCase,
  RenameCategoryItemUseCase
} from '../../../src/application/use-cases'
import { DomainError } from '../../../src/domain/errors/DomainError'
import { FakeCategoryRepository } from '../../mocks/FakeCategoryRepository'

function createCategoryFixture() {
  const repository = new FakeCategoryRepository()
  return {
    repository,
    listCatalog: new ListCategoriesUseCase(repository),
    createItem: new CreateCategoryItemUseCase(repository),
    renameItem: new RenameCategoryItemUseCase(repository),
    deleteItem: new DeleteCategoryItemUseCase(repository)
  }
}

describe('Category management', () => {
  it('creates universities, materials, and specialties with normalized whitespace', async () => {
    const { createItem, listCatalog } = createCategoryFixture()

    await createItem.execute({ kind: 'universities', name: '  USTHB  ' })
    await createItem.execute({ kind: 'materials', name: 'Algorithms   &   Complexity' })
    await createItem.execute({ kind: 'specialties', name: 'Artificial Intelligence' })
    const catalog = await listCatalog.execute()

    expect(catalog.universities.map((item) => item.name)).toEqual(['USTHB'])
    expect(catalog.materials.map((item) => item.name)).toEqual(['Algorithms & Complexity'])
    expect(catalog.specialties.map((item) => item.name)).toEqual(['Artificial Intelligence'])
  })

  it('rejects duplicate names ignoring letter case and extra spaces', async () => {
    const { createItem } = createCategoryFixture()
    await createItem.execute({ kind: 'universities', name: 'USTHB' })

    await expect(createItem.execute({ kind: 'universities', name: '  usthb ' })).rejects.toThrow(
      DomainError
    )
  })

  it('renames an entry to a unique name', async () => {
    const { createItem, renameItem } = createCategoryFixture()
    const usthb = await createItem.execute({ kind: 'universities', name: 'USTHB' })

    const renamed = await renameItem.execute({
      kind: 'universities',
      id: usthb.id,
      name: 'USTHB Algiers'
    })

    expect(renamed.name).toBe('USTHB Algiers')
  })

  it('rejects renaming an entry onto another existing name', async () => {
    const { createItem, renameItem } = createCategoryFixture()
    const usthb = await createItem.execute({ kind: 'universities', name: 'USTHB' })
    await createItem.execute({ kind: 'universities', name: 'ESI Algiers' })

    await expect(
      renameItem.execute({ kind: 'universities', id: usthb.id, name: 'esi algiers' })
    ).rejects.toThrow(DomainError)
  })

  it('blocks deletion while linked to published papers', async () => {
    const { repository, createItem, deleteItem } = createCategoryFixture()
    const material = await createItem.execute({ kind: 'materials', name: 'Machine Learning' })
    repository.setLinkedPapersCount('materials', material.id, 3)

    await expect(deleteItem.execute({ kind: 'materials', id: material.id })).rejects.toThrow(
      /Cannot delete "Machine Learning" while linked to 3 published paper/
    )
  })

  it('deletes an unlinked category entry', async () => {
    const { createItem, deleteItem, listCatalog } = createCategoryFixture()
    const material = await createItem.execute({ kind: 'materials', name: 'Machine Learning' })

    await deleteItem.execute({ kind: 'materials', id: material.id })

    const catalog = await listCatalog.execute()
    expect(catalog.materials).toHaveLength(0)
  })

  it('normalizes, deduplicates, updates, and removes search aliases cleanly', async () => {
    const { createItem, renameItem } = createCategoryFixture()
    const material = await createItem.execute({
      kind: 'materials',
      name: 'Algorithms & Complexity',
      aliases: [
        '  algo ',
        'ALGO',
        'algorithmique',
        'Algorithms & Complexity',
        '  ',
        'complexité',
        'الخوارزميات'
      ]
    })

    expect(material.aliases).toEqual(['algo', 'algorithmique', 'complexité', 'الخوارزميات'])

    // Renaming without sending aliases preserves existing aliases (while filtering canonical collisions)
    const renamed = await renameItem.execute({
      kind: 'materials',
      id: material.id,
      name: 'Algorithmique'
    })
    expect(renamed.name).toBe('Algorithmique')
    expect(renamed.aliases).toEqual(['algo', 'complexité', 'الخوارزميات'])

    // Explicitly updating aliases replaces and normalizes them
    const updated = await renameItem.execute({
      kind: 'materials',
      id: material.id,
      name: 'Algorithms & Complexity',
      aliases: ['ASD', ' asd ', 'algo']
    })
    expect(updated.aliases).toEqual(['ASD', 'algo'])

    // Removing all aliases clears them cleanly
    const cleared = await renameItem.execute({
      kind: 'materials',
      id: material.id,
      name: 'Algorithms & Complexity',
      aliases: []
    })
    expect(cleared.aliases).toEqual([])
  })

  it('rejects overly long aliases or exceeding the maximum alias count', async () => {
    const { createItem } = createCategoryFixture()

    await expect(
      createItem.execute({
        kind: 'universities',
        name: 'USTHB',
        aliases: ['a'.repeat(81)]
      })
    ).rejects.toThrow(DomainError)

    await expect(
      createItem.execute({
        kind: 'universities',
        name: 'USTHB',
        aliases: Array.from({ length: 26 }, (_, index) => `alias-${String(index)}`)
      })
    ).rejects.toThrow(DomainError)
  })
})
