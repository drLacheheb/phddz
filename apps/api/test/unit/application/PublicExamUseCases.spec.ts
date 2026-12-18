import { describe, expect, it } from 'vitest'

import {
  CreateCategoryItemUseCase,
  GetPublicExamPaperUseCase,
  ListPublicExamPapersUseCase,
  PublishExamPaperUseCase
} from '../../../src/application/use-cases'
import { DomainError } from '../../../src/domain'
import { FakeCategoryRepository } from '../../mocks/FakeCategoryRepository'
import { FakeExamPaperRepository } from '../../mocks/FakeExamPaperRepository'
import { FakeFileStorageGateway } from '../../mocks/FakeFileStorageGateway'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\npublic archive sample\n%%EOF')

function createPublicFixture() {
  const categoryRepo = new FakeCategoryRepository()
  const examRepo = new FakeExamPaperRepository(categoryRepo)
  const storage = new FakeFileStorageGateway()

  return {
    createCategory: new CreateCategoryItemUseCase(categoryRepo),
    publishExam: new PublishExamPaperUseCase(examRepo, categoryRepo, storage),
    listPublicExams: new ListPublicExamPapersUseCase(examRepo),
    getPublicExam: new GetPublicExamPaperUseCase(examRepo)
  }
}

async function seedCategories(fixture: ReturnType<typeof createPublicFixture>) {
  const usthb = await fixture.createCategory.execute({ kind: 'universities', name: 'USTHB' })
  const esi = await fixture.createCategory.execute({ kind: 'universities', name: 'ESI Algiers' })
  await fixture.createCategory.execute({ kind: 'universities', name: 'Empty Uni' })

  const ai = await fixture.createCategory.execute({
    kind: 'specialties',
    name: 'Artificial Intelligence'
  })
  const ds = await fixture.createCategory.execute({ kind: 'specialties', name: 'Data Science' })

  const ml = await fixture.createCategory.execute({ kind: 'materials', name: 'Machine Learning' })
  const dl = await fixture.createCategory.execute({ kind: 'materials', name: 'Deep Learning' })
  const algo = await fixture.createCategory.execute({ kind: 'materials', name: 'Algorithms' })
  await fixture.createCategory.execute({ kind: 'materials', name: 'Unused Material' })

  return { usthb, esi, ai, ds, ml, dl, algo }
}

async function seedPublishedArchive() {
  const fixture = createPublicFixture()

  const categories = await seedCategories(fixture)
  const { usthb, esi, ai, ds, ml, dl, algo } = categories
  const aiCoeff3 = await fixture.publishExam.execute({
    universityId: usthb.id,
    specialtyId: ai.id,
    year: 2025,
    coeff: 3,
    language: 'FR',
    materialIds: [ml.id, dl.id],
    file: { fileName: 'ai-c3.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF }
  })
  const aiCoeff1 = await fixture.publishExam.execute({
    universityId: usthb.id,
    specialtyId: ai.id,
    year: 2025,
    coeff: 1,
    language: 'FR',
    materialIds: [algo.id],
    file: { fileName: 'ai-c1.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF }
  })
  const dsEn = await fixture.publishExam.execute({
    universityId: esi.id,
    specialtyId: ds.id,
    year: 2024,
    coeff: 3,
    language: 'EN',
    materialIds: [ml.id],
    file: { fileName: 'ds-c3.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF }
  })

  return {
    ...fixture,

    categories,
    papers: { aiCoeff3, aiCoeff1, dsEn }
  }
}

describe('Public PhD exam archive use cases', () => {
  it('computes live facets only for categories with published papers', async () => {
    const { listPublicExams } = await seedPublishedArchive()

    const result = await listPublicExams.execute()

    expect(result.items).toHaveLength(3)
    expect(result.facets.totalPapers).toBe(3)
    expect(result.facets.universities).toEqual([
      expect.objectContaining({ name: 'ESI Algiers', count: 1 }),
      expect.objectContaining({ name: 'USTHB', count: 2 })
    ])
    expect(result.facets.materials.map((item) => [item.name, item.count])).toEqual([
      ['Machine Learning', 2],
      ['Algorithms', 1],
      ['Deep Learning', 1]
    ])
    expect(result.facets.years).toEqual([
      { year: 2025, count: 2 },
      { year: 2024, count: 1 }
    ])
  })

  it('filters by language and multiple material tags while preserving full archive facets', async () => {
    const { listPublicExams, categories, papers } = await seedPublishedArchive()

    const multiMaterial = await listPublicExams.execute({
      materialIds: [categories.ml.id, categories.dl.id]
    })
    expect(multiMaterial.items.map((item) => item.id)).toEqual([papers.aiCoeff3.id])
    expect(multiMaterial.facets.totalPapers).toBe(3)

    const englishOnly = await listPublicExams.execute({ language: 'EN' })
    expect(englishOnly.items.map((item) => item.id)).toEqual([papers.dsEn.id])
  })

  it('resolves the opposite coefficient companion paper for the same concours', async () => {
    const { getPublicExam, papers } = await seedPublishedArchive()

    const detail = await getPublicExam.execute(papers.aiCoeff3.id)

    expect(detail.exam.id).toBe(papers.aiCoeff3.id)
    expect(detail.companion?.id).toBe(papers.aiCoeff1.id)
  })

  it('returns null companion when only one paper exists for a concours', async () => {
    const { getPublicExam, papers } = await seedPublishedArchive()

    const detail = await getPublicExam.execute(papers.dsEn.id)

    expect(detail.exam.id).toBe(papers.dsEn.id)
    expect(detail.companion).toBeNull()
  })

  it('throws NOT_FOUND when requesting an unknown exam paper', async () => {
    const { getPublicExam } = createPublicFixture()

    await expect(getPublicExam.execute('missing-exam-id')).rejects.toThrow(DomainError)
  })

  it('paginates public exams while keeping full archive facets and clamping out-of-range pages', async () => {
    const { listPublicExams } = await seedPublishedArchive()

    const page1 = await listPublicExams.execute({ page: 1, pageSize: 2 })
    expect(page1.items).toHaveLength(2)
    expect(page1.facets.totalPapers).toBe(3)
    expect(page1.pagination).toEqual({
      page: 1,
      pageSize: 2,
      totalItems: 3,
      totalPages: 2,
      hasPreviousPage: false,
      hasNextPage: true
    })

    const clamped = await listPublicExams.execute({ page: 7, pageSize: 2 })
    expect(clamped.items).toHaveLength(1)
    expect(clamped.pagination.page).toBe(2)
    expect(clamped.pagination.hasPreviousPage).toBe(true)
    expect(clamped.pagination.hasNextPage).toBe(false)
  })
})
