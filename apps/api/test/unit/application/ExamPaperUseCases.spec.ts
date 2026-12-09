import { beforeEach, describe, expect, it } from 'vitest'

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

describe('PhD exam paper use cases (US-2.1, US-2.4, US-2.5)', () => {
  let categoryRepo: FakeCategoryRepository
  let examRepo: FakeExamPaperRepository
  let storage: FakeFileStorageGateway
  let createCategory: CreateCategoryItemUseCase
  let renameCategory: RenameCategoryItemUseCase
  let publishExam: PublishExamPaperUseCase
  let listExams: ListExamPapersUseCase
  let updateExam: UpdateExamPaperUseCase
  let deleteExam: DeleteExamPaperUseCase
  let getExamFile: GetExamPaperFileUseCase

  beforeEach(() => {
    categoryRepo = new FakeCategoryRepository()
    examRepo = new FakeExamPaperRepository(categoryRepo)
    storage = new FakeFileStorageGateway()
    createCategory = new CreateCategoryItemUseCase(categoryRepo)
    renameCategory = new RenameCategoryItemUseCase(categoryRepo)
    publishExam = new PublishExamPaperUseCase(examRepo, categoryRepo, storage)
    listExams = new ListExamPapersUseCase(examRepo)
    updateExam = new UpdateExamPaperUseCase(examRepo, categoryRepo, storage)
    deleteExam = new DeleteExamPaperUseCase(examRepo, storage)
    getExamFile = new GetExamPaperFileUseCase(examRepo, storage)
  })

  it('publishes an exam paper with multiple materials and clean derived filename', async () => {
    const usthb = await createCategory.execute({ kind: 'universities', name: 'USTHB' })
    const ai = await createCategory.execute({
      kind: 'specialties',
      name: 'Artificial Intelligence'
    })
    const ml = await createCategory.execute({ kind: 'materials', name: 'Machine Learning' })
    const nlp = await createCategory.execute({ kind: 'materials', name: 'NLP' })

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
    expect(await listExams.execute({ universityId: usthb.id, coeff: 3 })).toHaveLength(1)
  })

  it('rejects non PDF uploads without writing to storage', async () => {
    const usthb = await createCategory.execute({ kind: 'universities', name: 'USTHB' })
    const ai = await createCategory.execute({ kind: 'specialties', name: 'AI' })
    const ml = await createCategory.execute({ kind: 'materials', name: 'ML' })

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

    expect(await listExams.execute()).toHaveLength(0)
  })

  it('updates metadata, replaces PDF while deleting superseded file, and reflects category renames', async () => {
    const usthb = await createCategory.execute({ kind: 'universities', name: 'USTHB' })
    const ai = await createCategory.execute({ kind: 'specialties', name: 'AI' })
    const ml = await createCategory.execute({ kind: 'materials', name: 'Machine Learning' })
    const dl = await createCategory.execute({ kind: 'materials', name: 'Deep Learning' })

    const published = await publishExam.execute({
      universityId: usthb.id,
      specialtyId: ai.id,
      year: 2024,
      coeff: 3,
      language: 'FR',
      materialIds: [ml.id],
      file: { fileName: 'v1.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF_V1 }
    })

    const initialStored = await examRepo.findById(published.id)
    expect(initialStored).not.toBeNull()
    const oldStorageKey = initialStored?.storageKey ?? ''

    const updated = await updateExam.execute({
      id: published.id,
      universityId: usthb.id,
      specialtyId: ai.id,
      year: 2025,
      coeff: 3,
      language: 'EN',
      materialIds: [ml.id, dl.id],
      replacementFile: { fileName: 'v2.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF_V2 }
    })

    expect(updated.downloadFilename).toBe('USTHB_2025_AI_Coeff3_EN.pdf')
    expect(updated.materials).toHaveLength(2)
    expect(await storage.exists('published', oldStorageKey)).toBe(false)

    await renameCategory.execute({ kind: 'universities', id: usthb.id, name: 'USTHB Algiers' })
    const fileResult = await getExamFile.execute(published.id)
    expect(fileResult.downloadFilename).toBe('USTHB-Algiers_2025_AI_Coeff3_EN.pdf')
    expect(new TextDecoder().decode(fileResult.bytes)).toContain('version 2 corrected')
  })

  it('deletes an exam paper and removes its stored PDF file', async () => {
    const usthb = await createCategory.execute({ kind: 'universities', name: 'USTHB' })
    const ai = await createCategory.execute({ kind: 'specialties', name: 'AI' })
    const ml = await createCategory.execute({ kind: 'materials', name: 'ML' })

    const published = await publishExam.execute({
      universityId: usthb.id,
      specialtyId: ai.id,
      year: 2025,
      coeff: 1,
      language: 'FR',
      materialIds: [ml.id],
      file: { fileName: 'paper.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF_V1 }
    })

    const stored = await examRepo.findById(published.id)
    const storageKey = stored?.storageKey ?? ''
    expect(await storage.exists('published', storageKey)).toBe(true)

    await deleteExam.execute(published.id)
    expect(await listExams.execute()).toHaveLength(0)
    expect(await storage.exists('published', storageKey)).toBe(false)
  })

  it('rejects out of range exam years without storing a PDF', async () => {
    const usthb = await createCategory.execute({ kind: 'universities', name: 'USTHB' })
    const ai = await createCategory.execute({ kind: 'specialties', name: 'AI' })
    const ml = await createCategory.execute({ kind: 'materials', name: 'ML' })

    await expect(
      publishExam.execute({
        universityId: usthb.id,
        specialtyId: ai.id,
        year: 2016,
        coeff: 3,
        language: 'FR',
        materialIds: [ml.id],
        file: { fileName: 'old.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF_V1 }
      })
    ).rejects.toThrow(DomainError)

    await expect(
      publishExam.execute({
        universityId: usthb.id,
        specialtyId: ai.id,
        year: new Date().getFullYear() + 1,
        coeff: 3,
        language: 'FR',
        materialIds: [ml.id],
        file: { fileName: 'future.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF_V1 }
      })
    ).rejects.toThrow(DomainError)

    expect(await listExams.execute()).toHaveLength(0)
  })
})
