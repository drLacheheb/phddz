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

async function setupSeededCatalog() {
  const categories = new FakeCategoryRepository()
  const now = new Date('2026-01-10T00:00:00Z')
  const usthb = await categories.create('universities', {
    id: 'u-usthb',
    name: 'USTHB',
    normalizedName: 'usthb',
    now
  })
  const esi = await categories.create('universities', {
    id: 'u-esi',
    name: 'ESI Algiers',
    normalizedName: 'esi algiers',
    now
  })
  const oran = await categories.create('universities', {
    id: 'u-oran',
    name: 'Oran 1',
    normalizedName: 'oran 1',
    now
  })
  const compilation = await categories.create('materials', {
    id: 'm-comp',
    name: 'Compilation',
    normalizedName: 'compilation',
    now
  })
  const os = await categories.create('materials', {
    id: 'm-os',
    name: 'Operating Systems',
    normalizedName: 'operating systems',
    now
  })
  const emptyMat = await categories.create('materials', {
    id: 'm-empty',
    name: 'Unused Material',
    normalizedName: 'unused material',
    now
  })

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
  await addSheets.execute({
    coursePackId: compPack.id,
    category: 'td',
    items: [
      {
        title: 'TD 01',
        file: { fileName: 'td1.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF }
      }
    ]
  })
  await addSheets.execute({
    coursePackId: compPack.id,
    category: 'tp',
    items: [
      {
        title: 'TP 01',
        file: { fileName: 'tp1.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF }
      }
    ]
  })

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
