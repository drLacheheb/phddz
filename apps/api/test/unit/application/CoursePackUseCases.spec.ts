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

describe('Course Pack & Sheet Use Cases', () => {
  it('creates, updates, lists, and fetches a course pack', async () => {
    const h = await createTestHarness()
    const created = await h.createPack.execute({
      universityId: h.uni.id,
      materialId: h.mat.id,
      semester: 'S5',
      academicYear: '2024/2025',
      language: 'FR',
      track: 'LMD'
    })

    expect(created.universityName).toBe('USTHB')
    expect(created.materialName).toBe('Compilation')
    expect(created.counts.total).toBe(0)

    const updated = await h.updatePack.execute({
      id: created.id,
      universityId: h.uni.id,
      materialId: h.mat.id,
      semester: 'S6',
      academicYear: '2025/2026',
      language: 'EN',
      track: 'Ing'
    })

    expect(updated.semester).toBe('S6')
    expect(updated.track).toBe('Ing')
    const listed = await h.listPacks.execute({ semester: 'S6' })
    expect(listed.items.map((p) => p.id)).toEqual([created.id])
    expect(listed.totalCount).toBe(1)
    expect(listed.availableAcademicYears).toEqual(['2025/2026'])
    expect((await h.getPack.execute(created.id)).language).toBe('EN')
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

  it('uploads ordered PDF sheets, derives titles, and rejects non-PDF batches atomically', async () => {
    const h = await createTestHarness()
    const pack = await h.createPack.execute({
      universityId: h.uni.id,
      materialId: h.mat.id,
      semester: 'S5',
      academicYear: '2024/2025',
      language: 'FR',
      track: 'LMD'
    })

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
    const h = await createTestHarness()
    const pack = await h.createPack.execute({
      universityId: h.uni.id,
      materialId: h.mat.id,
      semester: 'S5',
      academicYear: '2024/2025',
      language: 'FR',
      track: null
    })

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

  it('renames, replaces PDF, reorders, streams with live filename, and deletes sheets and pack cleanly', async () => {
    const h = await createTestHarness()
    const pack = await h.createPack.execute({
      universityId: h.uni.id,
      materialId: h.mat.id,
      semester: 'S5',
      academicYear: '2024/2025',
      language: 'FR',
      track: 'LMD'
    })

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

    const updated = await h.updateSheet.execute({
      coursePackId: pack.id,
      sheetId: first.id,
      title: 'TD 01: Lexical Analysis',
      replacementFile: { fileName: 'td1-v2.pdf', mimeType: 'application/pdf', bytes: VALID_PDF_2 }
    })
    expect(updated.title).toBe('TD 01: Lexical Analysis')
    expect(updated.fileSizeBytes).toBe(VALID_PDF_2.byteLength)
    expect(h.storage.listKeys('published').length).toBe(2)

    const reordered = await h.reorderSheets.execute({
      coursePackId: pack.id,
      category: 'td',
      sheetIds: [second.id, first.id]
    })
    expect(reordered.map((sheet) => sheet.id)).toEqual([second.id, first.id])

    await expect(
      h.reorderSheets.execute({
        coursePackId: pack.id,
        category: 'td',
        sheetIds: [second.id]
      })
    ).rejects.toThrow(DomainError)

    await h.categories.rename('universities', {
      id: h.uni.id,
      name: 'USTHB Algiers',
      normalizedName: 'usthb algiers',
      now: new Date()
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
