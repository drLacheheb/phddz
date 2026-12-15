import { describe, expect, it } from 'vitest'

import {
  CreateCategoryItemUseCase,
  DeleteExamPaperUseCase,
  GetExamPaperFileUseCase,
  ListExamPapersUseCase,
  PublishExamPaperUseCase,
  RenameCategoryItemUseCase,
  UpdateExamPaperUseCase
} from '../../../src/application/use-cases'
import { DomainError } from '../../../src/domain'
import { FakeCategoryRepository } from '../../mocks/FakeCategoryRepository'
import { FakeExamPaperRepository } from '../../mocks/FakeExamPaperRepository'
import { FakeFileStorageGateway } from '../../mocks/FakeFileStorageGateway'

const SAMPLE_PDF_V1 = new TextEncoder().encode('%PDF-1.7\nversion 1\n%%EOF')
const SAMPLE_PDF_V2 = new TextEncoder().encode('%PDF-1.7\nversion 2 corrected\n%%EOF')

function createExamFixture() {
  const categoryRepo = new FakeCategoryRepository()
  const examRepo = new FakeExamPaperRepository(categoryRepo)
  const storage = new FakeFileStorageGateway()

  return {
    examRepo,
    storage,
    createCategory: new CreateCategoryItemUseCase(categoryRepo),
    renameCategory: new RenameCategoryItemUseCase(categoryRepo),
    publishExam: new PublishExamPaperUseCase(examRepo, categoryRepo, storage),
    listExams: new ListExamPapersUseCase(examRepo),
    updateExam: new UpdateExamPaperUseCase(examRepo, categoryRepo, storage),
    deleteExam: new DeleteExamPaperUseCase(examRepo, storage),
    getExamFile: new GetExamPaperFileUseCase(examRepo, storage)
  }
}

async function seedCoreCategories(createCategory: CreateCategoryItemUseCase) {
  const usthb = await createCategory.execute({ kind: 'universities', name: 'USTHB' })
  const ai = await createCategory.execute({
    kind: 'specialties',
    name: 'Artificial Intelligence'
  })
  const ml = await createCategory.execute({ kind: 'materials', name: 'Machine Learning' })
  const nlp = await createCategory.execute({ kind: 'materials', name: 'NLP' })
  return { usthb, ai, ml, nlp }
}

describe('PhD exam paper management', () => {
  it('publishes a paper with deduplicated materials and a clean download filename', async () => {
    const { createCategory, publishExam } = createExamFixture()
    const { usthb, ai, ml, nlp } = await seedCoreCategories(createCategory)

    const published = await publishExam.execute({
      universityId: usthb.id,
      specialtyId: ai.id,
      year: 2025,
      coeff: 3,
      language: 'FR',
      materialIds: [nlp.id, ml.id, ml.id],
      file: { fileName: 'scan_final_v2.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF_V1 }
    })

    expect(published.materials.map((material) => material.name)).toEqual([
      'Machine Learning',
      'NLP'
    ])
    expect(published.downloadFilename).toBe('USTHB_2025_Artificial-Intelligence_Coeff3_FR.pdf')
  })

  it('rejects non PDF uploads without writing to storage or the repository', async () => {
    const { createCategory, publishExam, listExams } = createExamFixture()
    const { usthb, ai, ml } = await seedCoreCategories(createCategory)

    await expect(
      publishExam.execute({
        universityId: usthb.id,
        specialtyId: ai.id,
        year: 2025,
        coeff: 1,
        language: 'FR',
        materialIds: [ml.id],
        file: {
          fileName: 'exam.png',
          mimeType: 'image/png',
          bytes: new TextEncoder().encode('fake png')
        }
      })
    ).rejects.toThrow(DomainError)

    expect((await listExams.execute()).items).toHaveLength(0)
  })

  it.each([2016, 2099])('rejects out of range year %i before storing a PDF', async (year) => {
    const { createCategory, publishExam, listExams } = createExamFixture()
    const { usthb, ai, ml } = await seedCoreCategories(createCategory)

    await expect(
      publishExam.execute({
        universityId: usthb.id,
        specialtyId: ai.id,
        year,
        coeff: 3,
        language: 'FR',
        materialIds: [ml.id],
        file: { fileName: 'exam.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF_V1 }
      })
    ).rejects.toThrow(DomainError)

    expect((await listExams.execute()).items).toHaveLength(0)
  })

  it('rolls back the stored PDF when saving exam metadata fails', async () => {
    const { examRepo, storage, createCategory, publishExam } = createExamFixture()
    const { usthb, ai, ml } = await seedCoreCategories(createCategory)
    examRepo.failNextWrite(new Error('Database write failed'))

    await expect(
      publishExam.execute({
        universityId: usthb.id,
        specialtyId: ai.id,
        year: 2025,
        coeff: 3,
        language: 'FR',
        materialIds: [ml.id],
        file: { fileName: 'exam.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF_V1 }
      })
    ).rejects.toThrow('Database write failed')

    expect(storage.listKeys('published')).toHaveLength(0)
  })

  it('replaces the PDF file and deletes the superseded file when updating a paper', async () => {
    const { examRepo, storage, createCategory, publishExam, updateExam } = createExamFixture()
    const { usthb, ai, ml, nlp } = await seedCoreCategories(createCategory)
    const published = await publishExam.execute({
      universityId: usthb.id,
      specialtyId: ai.id,
      year: 2024,
      coeff: 3,
      language: 'FR',
      materialIds: [ml.id],
      file: { fileName: 'v1.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF_V1 }
    })
    const previousKey = (await examRepo.findById(published.id))?.storageKey ?? ''

    const updated = await updateExam.execute({
      id: published.id,
      universityId: usthb.id,
      specialtyId: ai.id,
      year: 2025,
      coeff: 3,
      language: 'EN',
      materialIds: [ml.id, nlp.id],
      replacementFile: { fileName: 'v2.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF_V2 }
    })

    expect(updated.downloadFilename).toBe('USTHB_2025_Artificial-Intelligence_Coeff3_EN.pdf')
    expect(updated.materials).toHaveLength(2)
    expect(await storage.exists('published', previousKey)).toBe(false)
  })

  it('rolls back the replacement PDF and preserves the current file when an update fails', async () => {
    const { examRepo, storage, createCategory, publishExam, updateExam } = createExamFixture()
    const { usthb, ai, ml } = await seedCoreCategories(createCategory)
    const published = await publishExam.execute({
      universityId: usthb.id,
      specialtyId: ai.id,
      year: 2024,
      coeff: 3,
      language: 'FR',
      materialIds: [ml.id],
      file: { fileName: 'v1.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF_V1 }
    })
    const originalKey = (await examRepo.findById(published.id))?.storageKey ?? ''
    examRepo.failNextWrite(new Error('Update transaction failed'))

    await expect(
      updateExam.execute({
        id: published.id,
        universityId: usthb.id,
        specialtyId: ai.id,
        year: 2025,
        coeff: 3,
        language: 'EN',
        materialIds: [ml.id],
        replacementFile: { fileName: 'v2.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF_V2 }
      })
    ).rejects.toThrow('Update transaction failed')

    expect(storage.listKeys('published')).toEqual([originalKey])
  })

  it('derives the latest download filename dynamically after a category rename', async () => {
    const { createCategory, renameCategory, publishExam, getExamFile } = createExamFixture()
    const { usthb, ai, ml } = await seedCoreCategories(createCategory)
    const published = await publishExam.execute({
      universityId: usthb.id,
      specialtyId: ai.id,
      year: 2025,
      coeff: 3,
      language: 'FR',
      materialIds: [ml.id],
      file: { fileName: 'v1.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF_V1 }
    })
    await renameCategory.execute({ kind: 'universities', id: usthb.id, name: 'USTHB Algiers' })

    const fileResult = await getExamFile.execute(published.id)

    expect(fileResult.downloadFilename).toBe(
      'USTHB-Algiers_2025_Artificial-Intelligence_Coeff3_FR.pdf'
    )
  })

  it('reports not found when the stored PDF is missing from storage', async () => {
    const { examRepo, storage, createCategory, publishExam, getExamFile } = createExamFixture()
    const { usthb, ai, ml } = await seedCoreCategories(createCategory)
    const published = await publishExam.execute({
      universityId: usthb.id,
      specialtyId: ai.id,
      year: 2025,
      coeff: 1,
      language: 'FR',
      materialIds: [ml.id],
      file: { fileName: 'paper.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF_V1 }
    })
    const storageKey = (await examRepo.findById(published.id))?.storageKey ?? ''
    await storage.delete('published', storageKey)

    await expect(getExamFile.execute(published.id)).rejects.toThrow(/missing from storage/)
  })

  it('deletes an exam paper together with its stored PDF', async () => {
    const { examRepo, storage, createCategory, publishExam, deleteExam, listExams } =
      createExamFixture()
    const { usthb, ai, ml } = await seedCoreCategories(createCategory)
    const published = await publishExam.execute({
      universityId: usthb.id,
      specialtyId: ai.id,
      year: 2025,
      coeff: 1,
      language: 'FR',
      materialIds: [ml.id],
      file: { fileName: 'paper.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF_V1 }
    })
    const storageKey = (await examRepo.findById(published.id))?.storageKey ?? ''

    await deleteExam.execute(published.id)

    expect((await listExams.execute()).items).toHaveLength(0)
    expect(await storage.exists('published', storageKey)).toBe(false)
  })

  it('paginates admin exam listings with totalCount, availableYears, and page clamping', async () => {
    const { createCategory, publishExam, listExams } = createExamFixture()
    const { usthb, ai, ml } = await seedCoreCategories(createCategory)

    for (const year of [2023, 2024, 2025]) {
      await publishExam.execute({
        universityId: usthb.id,
        specialtyId: ai.id,
        year,
        coeff: 3,
        language: 'FR',
        materialIds: [ml.id],
        file: {
          fileName: `exam-${String(year)}.pdf`,
          mimeType: 'application/pdf',
          bytes: SAMPLE_PDF_V1
        }
      })
    }

    const page1 = await listExams.execute({ page: 1, pageSize: 2 })
    expect(page1.items).toHaveLength(2)
    expect(page1.totalCount).toBe(3)
    expect(page1.availableYears).toEqual([2025, 2024, 2023])
    expect(page1.pagination).toEqual({
      page: 1,
      pageSize: 2,
      totalItems: 3,
      totalPages: 2,
      hasPreviousPage: false,
      hasNextPage: true
    })

    const clamped = await listExams.execute({ page: 9, pageSize: 2 })
    expect(clamped.items).toHaveLength(1)
    expect(clamped.pagination.page).toBe(2)
    expect(clamped.pagination.hasPreviousPage).toBe(true)
    expect(clamped.pagination.hasNextPage).toBe(false)
  })
})
