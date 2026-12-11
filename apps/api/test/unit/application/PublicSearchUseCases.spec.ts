import { describe, expect, it } from 'vitest'

import {
  AddCourseSheetsUseCase,
  CreateCategoryItemUseCase,
  CreateCoursePackUseCase,
  GetPublicDiscoveryUseCase,
  PublishExamPaperUseCase,
  SearchPublicArchiveUseCase
} from '../../../src/application/use-cases'
import { FakeCategoryRepository } from '../../mocks/FakeCategoryRepository'
import { FakeCoursePackRepository } from '../../mocks/FakeCoursePackRepository'
import { FakeExamPaperRepository } from '../../mocks/FakeExamPaperRepository'
import { FakeFileStorageGateway } from '../../mocks/FakeFileStorageGateway'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\ndiscovery sample\n%%EOF')
const pdf = (fileName: string) => ({ fileName, mimeType: 'application/pdf', bytes: SAMPLE_PDF })

async function createSeededFixture() {
  const categories = new FakeCategoryRepository()
  const exams = new FakeExamPaperRepository(categories)
  const packs = new FakeCoursePackRepository(categories)
  const storage = new FakeFileStorageGateway()
  const createCategory = new CreateCategoryItemUseCase(categories)
  const publishExam = new PublishExamPaperUseCase(exams, categories, storage)
  const createPack = new CreateCoursePackUseCase(packs, categories)
  const addSheets = new AddCourseSheetsUseCase(packs, storage)

  const usthb = await createCategory.execute({ kind: 'universities', name: 'USTHB' })
  const esi = await createCategory.execute({ kind: 'universities', name: 'ESI Algiers' })
  const oran = await createCategory.execute({ kind: 'universities', name: 'Oran 1' })
  const ai = await createCategory.execute({ kind: 'specialties', name: 'Artificial Intelligence' })
  const net = await createCategory.execute({ kind: 'specialties', name: 'Réseaux & Sécurité' })
  const ml = await createCategory.execute({ kind: 'materials', name: 'Machine Learning' })
  const comp = await createCategory.execute({ kind: 'materials', name: 'Compilation' })
  const emptyMat = await createCategory.execute({ kind: 'materials', name: 'Empty Material' })

  await publishExam.execute({
    universityId: usthb.id,
    specialtyId: ai.id,
    year: 2025,
    coeff: 3,
    language: 'FR',
    materialIds: [ml.id],
    file: pdf('usthb-ai-2025.pdf')
  })
  await publishExam.execute({
    universityId: esi.id,
    specialtyId: net.id,
    year: 2024,
    coeff: 1,
    language: 'EN',
    materialIds: [ml.id],
    file: pdf('esi-net-2024.pdf')
  })

  const compPack = await createPack.execute({
    universityId: usthb.id,
    materialId: comp.id,
    semester: 'S5',
    academicYear: '2024/2025',
    language: 'FR',
    track: 'LMD'
  })
  await addSheets.execute({
    coursePackId: compPack.id,
    category: 'td',
    items: [{ title: 'TD 01', file: pdf('td01.pdf') }]
  })

  await createPack.execute({
    universityId: oran.id,
    materialId: emptyMat.id,
    semester: 'S5',
    academicYear: '2024/2025',
    language: 'FR',
    track: null
  })

  return {
    getDiscovery: new GetPublicDiscoveryUseCase(categories, exams, packs),
    searchArchive: new SearchPublicArchiveUseCase(categories, exams, packs)
  }
}

describe('Public search and discovery use cases', () => {
  it('computes accurate totals and excludes empty packs and inactive universities (CON-6)', async () => {
    const { getDiscovery } = await createSeededFixture()
    const result = await getDiscovery.execute()

    expect(result.totals).toEqual({ exams: 2, coursePacks: 1, universities: 2, materials: 2 })
    expect(result.activeUniversities.map((u) => [u.name, u.resourceCount])).toEqual([
      ['USTHB', 2],
      ['ESI Algiers', 1]
    ])
    expect(result.activeMaterials.map((m) => m.name)).toEqual(['Machine Learning', 'Compilation'])
    expect(result.recentItems).toHaveLength(3)
  })

  it('ranks multi-term matches matching all terms first and distinguishes exams from packs', async () => {
    const { searchArchive } = await createSeededFixture()

    const usthbAi = await searchArchive.execute('USTHB Artificial 2025')
    expect(usthbAi.exams[0]).toMatchObject({
      universityName: 'USTHB',
      specialtyName: 'Artificial Intelligence',
      year: 2025
    })

    const compS5 = await searchArchive.execute('compilation S5')
    expect(compS5.coursePacks[0]).toMatchObject({
      materialName: 'Compilation',
      semester: 'S5'
    })
    expect(compS5.coursePacks.some((pack) => pack.materialName === 'Empty Material')).toBe(false)
  })

  it('matches case-insensitively and ignores diacritics while returning empty results on zero matches', async () => {
    const { searchArchive } = await createSeededFixture()

    const accented = await searchArchive.execute('reseaux')
    expect(accented.exams.map((exam) => exam.specialtyName)).toEqual(['Réseaux & Sécurité'])

    const none = await searchArchive.execute('quantum photonics 2099')
    expect(none.exams).toHaveLength(0)
    expect(none.coursePacks).toHaveLength(0)
    expect(none.materials).toHaveLength(0)
  })
})
