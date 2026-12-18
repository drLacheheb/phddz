import { describe, expect, it } from 'vitest'

import {
  AddCourseSheetsUseCase,
  CreateCoursePackUseCase,
  DeleteCoursePackUseCase,
  DeleteCourseSheetUseCase,
  GetCoursePackUseCase,
  GetCourseSheetFileUseCase,
  ListCoursePacksUseCase,
  ReorderCourseSheetsUseCase,
  UpdateCoursePackUseCase,
  UpdateCourseSheetUseCase
} from '../../../src/application/use-cases'
import { DomainError } from '../../../src/domain'
import { FakeCategoryRepository } from '../../mocks/FakeCategoryRepository'
import { FakeCoursePackRepository } from '../../mocks/FakeCoursePackRepository'
import { FakeFileStorageGateway } from '../../mocks/FakeFileStorageGateway'

const VALID_PDF_1 = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')
const VALID_PDF_2 = new TextEncoder().encode('%PDF-1.7\n2 0 obj\n<< /V 2 >>\nendobj\n%%EOF')

async function createTestHarness() {
  const categories = new FakeCategoryRepository()
  const now = new Date('2026-01-10T00:00:00Z')
  const uni = await categories.create('universities', {
    id: 'u-usthb',
    name: 'USTHB',
    normalizedName: 'usthb',
    now
  })
  const mat = await categories.create('materials', {
    id: 'm-comp',
    name: 'Compilation',
    normalizedName: 'compilation',
    now
  })
  const courseRepo = new FakeCoursePackRepository(categories)
  const storage = new FakeFileStorageGateway()

  return {
    categories,
    courseRepo,
    storage,
    uni,
    mat,
    createPack: new CreateCoursePackUseCase(courseRepo, categories),
    updatePack: new UpdateCoursePackUseCase(courseRepo, categories),
    getPack: new GetCoursePackUseCase(courseRepo),
    listPacks: new ListCoursePacksUseCase(courseRepo),
    deletePack: new DeleteCoursePackUseCase(courseRepo, storage),
    addSheets: new AddCourseSheetsUseCase(courseRepo, storage),
    updateSheet: new UpdateCourseSheetUseCase(courseRepo, storage),
    reorderSheets: new ReorderCourseSheetsUseCase(courseRepo),
    deleteSheet: new DeleteCourseSheetUseCase(courseRepo, storage),
    getSheetFile: new GetCourseSheetFileUseCase(courseRepo, storage)
  }
}

async function createPackFixture(track: 'LMD' | null = 'LMD') {
  const h = await createTestHarness()
  const pack = await h.createPack.execute({
    universityId: h.uni.id,
    materialId: h.mat.id,
    semester: 'S5',
    academicYear: '2024/2025',
    language: 'FR',
    track
  })

  return { h, pack }
}

async function createSheetFixture() {
  const { h, pack } = await createPackFixture()
  const [first, second] = await h.addSheets.execute({
    coursePackId: pack.id,
    category: 'td',
    items: [
      {
        title: 'TD 01',
        file: { fileName: 'td1.pdf', mimeType: 'application/pdf', bytes: VALID_PDF_1 }
      },
      {
        title: 'TD 02',
        file: { fileName: 'td2.pdf', mimeType: 'application/pdf', bytes: VALID_PDF_1 }
      }
    ]
  })
  if (!first || !second) {
    throw new Error('Expected two created sheets')
  }

  return { h, pack, first, second }
}

async function createUpdatedPack() {
  const { h, pack } = await createPackFixture()
  const updated = await h.updatePack.execute({
    id: pack.id,
    universityId: h.uni.id,
    materialId: h.mat.id,
    semester: 'S6',
    academicYear: '2025/2026',
    language: 'EN',
    track: 'Ing'
  })
  return { h, pack, updated }
}

describe('Course Pack & Sheet Use Cases', () => {
  it('creates an empty pack with its university and material names', async () => {
    const { pack } = await createPackFixture()
    expect(pack.universityName).toBe('USTHB')
    expect(pack.materialName).toBe('Compilation')
    expect(pack.counts.total).toBe(0)
  })

  it('returns the updated semester and track', async () => {
    const { updated } = await createUpdatedPack()
    expect(updated.semester).toBe('S6')
    expect(updated.track).toBe('Ing')
  })

  it('lists a pack under its new semester and academic year', async () => {
    const { h, pack } = await createUpdatedPack()
    const listed = await h.listPacks.execute({ semester: 'S6' })
    expect(listed.items.map((p) => p.id)).toEqual([pack.id])
    expect(listed.totalCount).toBe(1)
    expect(listed.availableAcademicYears).toEqual(['2025/2026'])
  })

  it('fetches the new language after an update', async () => {
    const { h, pack } = await createUpdatedPack()
    expect((await h.getPack.execute(pack.id)).language).toBe('EN')
  })

  it('rejects missing categories when creating a course pack', async () => {
    const h = await createTestHarness()

    await expect(
      h.createPack.execute({
        universityId: 'missing-uni',
        materialId: h.mat.id,
        semester: 'S5',
        academicYear: '2024/2025',
        language: 'FR',
        track: null
      })
    ).rejects.toThrow(DomainError)
  })

  it('rejects a mixed PDF batch without storing any files', async () => {
    const { h, pack } = await createPackFixture()
    await expect(
      h.addSheets.execute({
        coursePackId: pack.id,
        category: 'td',
        items: [
          { file: { fileName: 'TD_01.pdf', mimeType: 'application/pdf', bytes: VALID_PDF_1 } },
          {
            file: {
              fileName: 'notes.txt',
              mimeType: 'text/plain',
              bytes: new TextEncoder().encode('hello')
            }
          }
        ]
      })
    ).rejects.toThrow(DomainError)
    expect(h.storage.listKeys('published').length).toBe(0)
  })
  it('preserves sheet order and derives missing titles', async () => {
    const { h, pack } = await createPackFixture()
    const added = await h.addSheets.execute({
      coursePackId: pack.id,
      category: 'td',
      items: [
        {
          title: 'TD 01: Lexical Analysis',
          file: { fileName: 'td1.pdf', mimeType: 'application/pdf', bytes: VALID_PDF_1 }
        },
        {
          file: { fileName: 'TD_02_LL1.pdf', mimeType: 'application/pdf', bytes: VALID_PDF_2 }
        }
      ]
    })

    expect(added.map((s) => [s.displayOrder, s.title])).toEqual([
      [0, 'TD 01: Lexical Analysis'],
      [1, 'TD 02 LL1']
    ])
    expect(h.storage.listKeys('published').length).toBe(2)
  })
  it('cleans up newly saved storage files when adding sheets fails in the repository', async () => {
    const { h, pack } = await createPackFixture(null)
    h.courseRepo.failNextWrite(new Error('DB write failed'))

    await expect(
      h.addSheets.execute({
        coursePackId: pack.id,
        category: 'cours',
        items: [
          { file: { fileName: 'cours.pdf', mimeType: 'application/pdf', bytes: VALID_PDF_1 } }
        ]
      })
    ).rejects.toThrow('DB write failed')

    expect(h.storage.listKeys('published').length).toBe(0)
  })

  it('streams the replacement PDF under the current university and sheet names', async () => {
    const { h, pack, first } = await createSheetFixture()
    const updated = await h.updateSheet.execute({
      coursePackId: pack.id,
      sheetId: first.id,
      title: 'TD 01: Lexical Analysis',
      replacementFile: { fileName: 'td1-v2.pdf', mimeType: 'application/pdf', bytes: VALID_PDF_2 }
    })
    expect(updated.title).toBe('TD 01: Lexical Analysis')
    expect(updated.fileSizeBytes).toBe(VALID_PDF_2.byteLength)
    expect(h.storage.listKeys('published').length).toBe(2)

    await h.categories.rename('universities', {
      id: h.uni.id,
      name: 'USTHB Algiers',
      normalizedName: 'usthb algiers',
      now: new Date('2026-01-11T00:00:00Z')
    })

    const downloaded = await h.getSheetFile.execute({ coursePackId: pack.id, sheetId: first.id })
    expect(downloaded.downloadFilename).toBe(
      'USTHB-Algiers_S5_Compilation_TD-01-Lexical-Analysis.pdf'
    )
    expect(downloaded.sizeBytes).toBe(VALID_PDF_2.byteLength)
    const openedSheet = await downloaded.openStream()
    expect(new Uint8Array(await new Response(openedSheet?.stream).arrayBuffer())).toEqual(
      VALID_PDF_2
    )
  })
  it('applies a complete sheet reorder', async () => {
    const { h, pack, first, second } = await createSheetFixture()
    const reordered = await h.reorderSheets.execute({
      coursePackId: pack.id,
      category: 'td',
      sheetIds: [second.id, first.id]
    })
    expect(reordered.map((sheet) => sheet.id)).toEqual([second.id, first.id])
  })
  it('rejects an incomplete reorder', async () => {
    const { h, pack, second } = await createSheetFixture()
    await expect(
      h.reorderSheets.execute({
        coursePackId: pack.id,
        category: 'td',
        sheetIds: [second.id]
      })
    ).rejects.toThrow(DomainError)
  })
  it('removes only the deleted sheet until its pack is removed', async () => {
    const { h, pack, second } = await createSheetFixture()
    await h.deleteSheet.execute({ coursePackId: pack.id, sheetId: second.id })
    expect(h.storage.listKeys('published').length).toBe(1)

    await h.deletePack.execute(pack.id)
    expect(h.storage.listKeys('published').length).toBe(0)
  })
  it('paginates admin course packs while preserving totalCount and availableAcademicYears', async () => {
    const h = await createTestHarness()
    for (const [semester, academicYear] of [
      ['S3', '2023/2024'],
      ['S4', '2024/2025'],
      ['S5', '2025/2026']
    ] as const) {
      await h.createPack.execute({
        universityId: h.uni.id,
        materialId: h.mat.id,
        semester,
        academicYear,
        language: 'FR',
        track: 'LMD'
      })
    }

    const page2 = await h.listPacks.execute({ page: 2, pageSize: 2 })
    expect(page2.items).toHaveLength(1)
    expect(page2.totalCount).toBe(3)
    expect(page2.availableAcademicYears).toEqual(['2025/2026', '2024/2025', '2023/2024'])
    expect(page2.pagination).toEqual({
      page: 2,
      pageSize: 2,
      totalItems: 3,
      totalPages: 2,
      hasPreviousPage: true,
      hasNextPage: false
    })

    const filtered = await h.listPacks.execute({ semester: 'S5', page: 5, pageSize: 2 })
    expect(filtered.items).toHaveLength(1)
    expect(filtered.totalCount).toBe(3)
    expect(filtered.pagination.page).toBe(1)
  })
})
