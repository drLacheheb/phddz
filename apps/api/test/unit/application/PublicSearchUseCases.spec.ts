import { describe, expect, it } from 'vitest'

import {
  AddCourseSheetsUseCase,
  CreateCategoryItemUseCase,
  CreateCoursePackUseCase,
  GetPublicDiscoveryUseCase,
  ListPublicMaterialsUseCase,
  PublishExamPaperUseCase,
  RenameCategoryItemUseCase,
  SearchPublicArchiveUseCase
} from '../../../src/application/use-cases'
import { FakeCategoryRepository } from '../../mocks/FakeCategoryRepository'
import { FakeCoursePackRepository } from '../../mocks/FakeCoursePackRepository'
import { FakeExamPaperRepository } from '../../mocks/FakeExamPaperRepository'
import { FakeFileStorageGateway } from '../../mocks/FakeFileStorageGateway'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\ndiscovery sample\n%%EOF')
const pdf = (fileName: string) => ({ fileName, mimeType: 'application/pdf', bytes: SAMPLE_PDF })

function createHarness() {
  const categories = new FakeCategoryRepository()
  const exams = new FakeExamPaperRepository(categories)
  const packs = new FakeCoursePackRepository(categories)
  const storage = new FakeFileStorageGateway()
  const createCategory = new CreateCategoryItemUseCase(categories)
  const publishExam = new PublishExamPaperUseCase(exams, categories, storage)
  const createPack = new CreateCoursePackUseCase(packs, categories)
  const addSheets = new AddCourseSheetsUseCase(packs, storage)
  return { categories, exams, packs, createCategory, publishExam, createPack, addSheets }
}

async function createCatalog() {
  const harness = createHarness()
  const { createCategory } = harness
  const usthb = await createCategory.execute({
    kind: 'universities',
    name: 'USTHB',
    aliases: ['Bab Ezzouar', 'Houari Boumediene']
  })
  const esi = await createCategory.execute({ kind: 'universities', name: 'ESI Algiers' })
  const oran = await createCategory.execute({ kind: 'universities', name: 'Oran 1' })
  const ai = await createCategory.execute({
    kind: 'specialties',
    name: 'Artificial Intelligence',
    aliases: ['IA', 'AI']
  })
  const net = await createCategory.execute({ kind: 'specialties', name: 'Réseaux & Sécurité' })
  const ml = await createCategory.execute({
    kind: 'materials',
    name: 'Machine Learning',
    aliases: ['ML', 'apprentissage automatique', 'تعلم الآلة']
  })
  const comp = await createCategory.execute({ kind: 'materials', name: 'Compilation' })
  const emptyMat = await createCategory.execute({ kind: 'materials', name: 'Empty Material' })

  return { ...harness, usthb, esi, oran, ai, net, ml, comp, emptyMat }
}

type Catalog = Awaited<ReturnType<typeof createCatalog>>
async function seedExams({ publishExam, usthb, esi, ai, net, ml }: Catalog) {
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
}

async function seedCourses({ createPack, addSheets, usthb, comp, oran, emptyMat }: Catalog) {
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
}

async function createSeededFixture() {
  const catalog = await createCatalog()
  await seedExams(catalog)
  await seedCourses(catalog)
  const { usthb, ml, categories, exams, packs } = catalog
  return {
    ids: { usthb: usthb.id, ml: ml.id },
    renameCategory: new RenameCategoryItemUseCase(categories),
    getDiscovery: new GetPublicDiscoveryUseCase(categories, exams, packs),
    listMaterials: new ListPublicMaterialsUseCase(categories, exams, packs),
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

  it('matches bilingual & shorthand search aliases and stops matching once an alias is removed', async () => {
    const { ids, renameCategory, searchArchive, listMaterials } = await createSeededFixture()

    const byShorthand = await searchArchive.execute('Bab Ezzouar IA 2025')
    expect(byShorthand.exams[0]).toMatchObject({
      universityName: 'USTHB',
      specialtyName: 'Artificial Intelligence'
    })

    const byFrenchPack = await searchArchive.execute('Houari Boumediene S5')
    expect(byFrenchPack.coursePacks[0]).toMatchObject({
      universityName: 'USTHB',
      materialName: 'Compilation'
    })

    const byArabicMaterial = await searchArchive.execute('تعلم الآلة')
    expect(byArabicMaterial.materials.map((item) => item.name)).toEqual(['Machine Learning'])
    expect(byArabicMaterial.exams.length).toBe(2)

    const directoryByAlias = await listMaterials.execute({ query: 'apprentissage' })
    expect(directoryByAlias.items.map((item) => item.name)).toEqual(['Machine Learning'])

    // Remove the "Bab Ezzouar" alias and confirm search stops matching it while canonical USTHB works
    await renameCategory.execute({
      kind: 'universities',
      id: ids.usthb,
      name: 'USTHB',
      aliases: ['Houari Boumediene']
    })

    const removedAlias = await searchArchive.execute('Bab Ezzouar')
    expect(removedAlias.exams).toHaveLength(0)
    expect(removedAlias.coursePacks).toHaveLength(0)

    const canonicalStillMatches = await searchArchive.execute('USTHB')
    expect(canonicalStillMatches.exams[0]?.universityName).toBe('USTHB')
  })
})
