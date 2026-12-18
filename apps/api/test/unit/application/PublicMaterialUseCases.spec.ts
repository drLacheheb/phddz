import { getMaterialHubPath, getMaterialSlug, toMaterialSlug } from 'contracts'
import { describe, expect, it } from 'vitest'

import {
  AddCourseSheetsUseCase,
  CreateCategoryItemUseCase,
  CreateCoursePackUseCase,
  GetPublicMaterialHubUseCase,
  ListPublicMaterialsUseCase,
  PublishExamPaperUseCase
} from '../../../src/application/use-cases'
import { DomainError } from '../../../src/domain'
import { FakeCategoryRepository } from '../../mocks/FakeCategoryRepository'
import { FakeCoursePackRepository } from '../../mocks/FakeCoursePackRepository'
import { FakeExamPaperRepository } from '../../mocks/FakeExamPaperRepository'
import { FakeFileStorageGateway } from '../../mocks/FakeFileStorageGateway'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\nmaterial hub sample\n%%EOF')
const pdf = (fileName: string) => ({ fileName, mimeType: 'application/pdf', bytes: SAMPLE_PDF })

function createFixture() {
  const categories = new FakeCategoryRepository()
  const exams = new FakeExamPaperRepository(categories)
  const packs = new FakeCoursePackRepository(categories)
  const storage = new FakeFileStorageGateway()
  return {
    createCategory: new CreateCategoryItemUseCase(categories),
    publishExam: new PublishExamPaperUseCase(exams, categories, storage),
    createPack: new CreateCoursePackUseCase(packs, categories),
    addSheets: new AddCourseSheetsUseCase(packs, storage),
    listMaterials: new ListPublicMaterialsUseCase(categories, exams, packs),
    getHub: new GetPublicMaterialHubUseCase(categories, exams, packs)
  }
}

async function seedCategories(fixture: ReturnType<typeof createFixture>) {
  const category = (kind: 'universities' | 'specialties' | 'materials', name: string) =>
    fixture.createCategory.execute({ kind, name })

  const usthb = await category('universities', 'USTHB')
  const ai = await category('specialties', 'Artificial Intelligence')
  const ml = await category('materials', 'Machine Learning')
  const algo = await category('materials', 'Algorithms & Complexity')
  const compilation = await category('materials', 'Compilation')
  const emptyPackMaterial = await category('materials', 'Databases')
  await category('materials', 'Unused Material')

  return { usthb, ai, ml, algo, compilation, emptyPackMaterial }
}

async function seedMaterials() {
  const fixture = createFixture()

  const { usthb, ai, ml, algo, compilation, emptyPackMaterial } = await seedCategories(fixture)
  await fixture.publishExam.execute({
    universityId: usthb.id,
    specialtyId: ai.id,
    year: 2025,
    coeff: 3,
    language: 'FR',
    materialIds: [ml.id, algo.id],
    file: pdf('ai.pdf')
  })

  const pack = (materialId: string) =>
    fixture.createPack.execute({
      universityId: usthb.id,
      materialId,
      semester: 'S5',
      academicYear: '2024/2025',
      language: 'FR',
      track: 'LMD'
    })

  const mlPack = await pack(ml.id)
  const compilationPack = await pack(compilation.id)
  await pack(emptyPackMaterial.id)
  for (const target of [mlPack, compilationPack]) {
    await fixture.addSheets.execute({
      coursePackId: target.id,
      category: 'td',
      items: [{ title: 'TD 01', file: pdf('td01.pdf') }]
    })
  }

  return { ...fixture, materials: { ml, algo, compilation, emptyPackMaterial } }
}

describe('Material slugs', () => {
  it('builds deterministic ASCII slugs with readable symbol words', () => {
    expect(toMaterialSlug('Machine Learning')).toBe('machine-learning')
    expect(toMaterialSlug('Algorithms & Complexity')).toBe('algorithms-and-complexity')
    expect(toMaterialSlug('C++')).toBe('c-plus-plus')
    expect(toMaterialSlug('C#')).toBe('c-sharp')
    expect(toMaterialSlug('  Réseaux Avancés  ')).toBe('reseaux-avances')
  })

  it('falls back to the material ID when the name has no ASCII characters', () => {
    expect(getMaterialSlug({ id: 'm-1', name: 'شبكات' })).toBe('m-1')
    expect(getMaterialHubPath({ id: 'm-2', name: 'Machine Learning' })).toBe(
      '/materials/machine-learning'
    )
  })
})

describe('Public material use cases', () => {
  it('lists only materials with published exams or non empty course packs (CON-6)', async () => {
    const { listMaterials } = await seedMaterials()
    const result = await listMaterials.execute()

    expect(result.totalMaterials).toBe(3)
    expect(result.items.map((item) => [item.name, item.examCount, item.coursePackCount])).toEqual([
      ['Algorithms & Complexity', 1, 0],
      ['Compilation', 0, 1],
      ['Machine Learning', 1, 1]
    ])
    expect(result.items.map((item) => item.slug)).toContain('machine-learning')
  })

  it('filters the directory by scope and name query while keeping the total', async () => {
    const { listMaterials } = await seedMaterials()

    const withExams = await listMaterials.execute({ only: 'exams' })
    expect(withExams.items.map((item) => item.name)).toEqual([
      'Algorithms & Complexity',
      'Machine Learning'
    ])
    expect(withExams.totalMaterials).toBe(3)

    const withCourses = await listMaterials.execute({ only: 'courses' })
    expect(withCourses.items.map((item) => item.name)).toEqual(['Compilation', 'Machine Learning'])

    const searched = await listMaterials.execute({ query: 'compil' })
    expect(searched.items.map((item) => item.name)).toEqual(['Compilation'])
  })

  it('returns a hub with separated exams and non empty course packs by slug or ID', async () => {
    const { getHub, materials } = await seedMaterials()

    const hub = await getHub.execute('machine-learning')
    expect(hub.material.name).toBe('Machine Learning')
    expect(hub.exams).toHaveLength(1)
    expect(hub.coursePacks).toHaveLength(1)

    const byId = await getHub.execute(materials.compilation.id)
    expect(byId.exams).toHaveLength(0)
    expect(byId.coursePacks.map((pack) => pack.materialName)).toEqual(['Compilation'])
  })

  it('returns NOT_FOUND for unused, empty pack only, and missing materials (CON-6)', async () => {
    const { getHub } = await seedMaterials()

    for (const slug of ['unused-material', 'databases', 'does-not-exist']) {
      await expect(getHub.execute(slug)).rejects.toBeInstanceOf(DomainError)
    }
  })
})
