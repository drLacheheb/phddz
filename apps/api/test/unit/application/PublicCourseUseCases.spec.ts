import { describe, expect, it } from 'vitest'

import {
  AddCourseSheetsUseCase,
  CreateCoursePackUseCase,
  GetPublicCoursePackUseCase,
  ListPublicCoursePacksUseCase
} from '../../../src/application/use-cases'
import { DomainError } from '../../../src/domain'
import { FakeCategoryRepository } from '../../mocks/FakeCategoryRepository'
import { FakeCoursePackRepository } from '../../mocks/FakeCoursePackRepository'
import { FakeFileStorageGateway } from '../../mocks/FakeFileStorageGateway'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')

async function seedCategories() {
  const categories = new FakeCategoryRepository()
  const now = new Date('2026-01-10T00:00:00Z')
  const create = (kind: 'universities' | 'materials', id: string, name: string) =>
    categories.create(kind, { id, name, normalizedName: name.toLowerCase(), now })
  const usthb = await create('universities', 'u-usthb', 'USTHB')
  const esi = await create('universities', 'u-esi', 'ESI Algiers')
  const oran = await create('universities', 'u-oran', 'Oran 1')
  const compilation = await create('materials', 'm-comp', 'Compilation')
  const os = await create('materials', 'm-os', 'Operating Systems')
  const emptyMat = await create('materials', 'm-empty', 'Unused Material')

  return { categories, usthb, esi, oran, compilation, os, emptyMat }
}

async function addCompilationSheets(addSheets: AddCourseSheetsUseCase, coursePackId: string) {
  await addSheets.execute({
    coursePackId,
    category: 'td',
    items: [
      {
        title: 'TD 01',
        file: { fileName: 'td1.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF }
      }
    ]
  })
  await addSheets.execute({
    coursePackId,
    category: 'tp',
    items: [
      {
        title: 'TP 01',
        file: { fileName: 'tp1.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF }
      }
    ]
  })
}

async function seedOperatingSystems(
  createPack: CreateCoursePackUseCase,
  addSheets: AddCourseSheetsUseCase,
  { esi, os }: Awaited<ReturnType<typeof seedCategories>>
) {
  const osPack = await createPack.execute({
    universityId: esi.id,
    materialId: os.id,
    semester: 'S4',
    academicYear: '2024/2025',
    language: 'EN',
    track: 'Ing'
  })
  await addSheets.execute({
    coursePackId: osPack.id,
    category: 'cours',
    items: [
      {
        title: 'Cours 1',
        file: { fileName: 'c1.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF }
      }
    ]
  })

  return osPack
}

async function setupSeededCatalog() {
  const catalog = await seedCategories()
  const { categories, usthb, oran, compilation, emptyMat } = catalog
  const courseRepo = new FakeCoursePackRepository(categories)
  const storage = new FakeFileStorageGateway()
  const createPack = new CreateCoursePackUseCase(courseRepo, categories)
  const addSheets = new AddCourseSheetsUseCase(courseRepo, storage)

  const compPack = await createPack.execute({
    universityId: usthb.id,
    materialId: compilation.id,
    semester: 'S5',
    academicYear: '2024/2025',
    language: 'FR',
    track: 'LMD'
  })

  await addCompilationSheets(addSheets, compPack.id)
  const osPack = await seedOperatingSystems(createPack, addSheets, catalog)
  const emptyPack = await createPack.execute({
    universityId: oran.id,
    materialId: emptyMat.id,
    semester: 'S5',
    academicYear: '2023/2024',
    language: 'FR',
    track: null
  })

  return {
    compPack,
    osPack,
    emptyPack,
    listPublic: new ListPublicCoursePacksUseCase(courseRepo),
    getPublic: new GetPublicCoursePackUseCase(courseRepo)
  }
}

describe('Public Course Pack Use Cases (US-3.2 & CON-6)', () => {
  it('excludes empty course packs from listings, facets, and detail lookups', async () => {
    const h = await setupSeededCatalog()

    const result = await h.listPublic.execute({})
    expect(result.items.map((item) => item.id)).toEqual([h.compPack.id, h.osPack.id])
    expect(result.facets.totalPacks).toBe(2)
    expect(result.facets.universities.map((u) => u.name)).toEqual(['ESI Algiers', 'USTHB'])
    expect(result.facets.materials.map((m) => m.name)).toEqual(['Compilation', 'Operating Systems'])

    await expect(h.getPublic.execute(h.emptyPack.id)).rejects.toThrow(DomainError)
    const detail = await h.getPublic.execute(h.compPack.id)
    expect(detail.sheets).toHaveLength(2)
  })

  it('filters non-empty packs by semester and required resource categories while keeping full facets', async () => {
    const h = await setupSeededCatalog()

    const s5WithTp = await h.listPublic.execute({
      semester: 'S5',
      requiredCategories: ['td', 'tp']
    })
    expect(s5WithTp.items.map((item) => item.id)).toEqual([h.compPack.id])
    expect(s5WithTp.facets.totalPacks).toBe(2)

    const s5WithCours = await h.listPublic.execute({
      semester: 'S5',
      requiredCategories: ['cours']
    })
    expect(s5WithCours.items).toHaveLength(0)
  })

  it('paginates public course packs while preserving full archive facets', async () => {
    const h = await setupSeededCatalog()

    const page1 = await h.listPublic.execute({ page: 1, pageSize: 1 })
    expect(page1.items).toHaveLength(1)
    expect(page1.facets.totalPacks).toBe(2)
    expect(page1.pagination).toEqual({
      page: 1,
      pageSize: 1,
      totalItems: 2,
      totalPages: 2,
      hasPreviousPage: false,
      hasNextPage: true
    })

    const clamped = await h.listPublic.execute({ page: 9, pageSize: 1 })
    expect(clamped.items).toHaveLength(1)
    expect(clamped.pagination.page).toBe(2)
  })
})
