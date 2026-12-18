import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import type {
  CategoryItemDto,
  PublicCoursePackListResponseDto,
  PublicDiscoveryResponseDto,
  PublicExamListResponseDto,
  PublicMaterialListResponseDto,
  PublicSearchResponseDto
} from 'contracts'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  AddCourseSheetsUseCase,
  CreateCategoryItemUseCase,
  CreateCoursePackUseCase,
  DeleteCategoryItemUseCase,
  ListCategoriesUseCase,
  PublishExamPaperUseCase,
  RenameCategoryItemUseCase
} from '../../src/application/use-cases'
import { LocalFileStorageGateway } from '../../src/infrastructure/gateways'
import { createAdminCategoriesRoutes } from '../../src/presentation/http/routes/admin/categories.routes'
import { createTestPostgres, type TestPostgresInstance } from './createTestDatabase'
import { createPublicArchive } from './publicArchive'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')
const pdf = (fileName: string) => ({ fileName, mimeType: 'application/pdf', bytes: SAMPLE_PDF })

function buildTestApp(pg: TestPostgresInstance, storageDir: string) {
  const storage = new LocalFileStorageGateway(storageDir)

  const { app, categories, exams, packs } = createPublicArchive(pg, storage)
  const createCategory = new CreateCategoryItemUseCase(categories)
  const renameCategory = new RenameCategoryItemUseCase(categories)

  app.route(
    '/api/admin/categories',
    createAdminCategoriesRoutes({
      listCategoriesUseCase: new ListCategoriesUseCase(categories),
      createCategoryItemUseCase: createCategory,
      renameCategoryItemUseCase: renameCategory,
      deleteCategoryItemUseCase: new DeleteCategoryItemUseCase(categories)
    })
  )

  return {
    app,
    createCategory,
    publishExam: new PublishExamPaperUseCase(exams, categories, storage),
    createPack: new CreateCoursePackUseCase(packs, categories),
    addSheets: new AddCourseSheetsUseCase(packs, storage)
  }
}

describe('Public Discovery & Search HTTP routes (PGlite integration)', () => {
  let pg: TestPostgresInstance
  let tempStorageDir = ''

  beforeAll(async () => {
    pg = await createTestPostgres()
  })

  beforeEach(async () => {
    await pg.reset()
    tempStorageDir = await mkdtemp(path.join(os.tmpdir(), 'phddz-pub-search-'))
  })

  afterEach(async () => {
    if (tempStorageDir) {
      await rm(tempStorageDir, { recursive: true, force: true })
    }
  })

  afterAll(async () => {
    await pg.close()
  })

  it('serves live discovery totals and multi-term accent-insensitive search without auth', async () => {
    const ctx = buildTestApp(pg, tempStorageDir)
    const usthb = await ctx.createCategory.execute({ kind: 'universities', name: 'USTHB' })
    const oran = await ctx.createCategory.execute({ kind: 'universities', name: 'Oran 1' })
    const ai = await ctx.createCategory.execute({
      kind: 'specialties',
      name: 'Artificial Intelligence'
    })
    const ml = await ctx.createCategory.execute({ kind: 'materials', name: 'Machine Learning' })
    const emptyMat = await ctx.createCategory.execute({ kind: 'materials', name: 'Hidden Topic' })

    await ctx.publishExam.execute({
      universityId: usthb.id,
      specialtyId: ai.id,
      year: 2025,
      coeff: 3,
      language: 'FR',
      materialIds: [ml.id],
      file: pdf('usthb-ai.pdf')
    })

    const mlPack = await ctx.createPack.execute({
      universityId: usthb.id,
      materialId: ml.id,
      semester: 'S7',
      academicYear: '2024/2025',
      language: 'FR',
      track: 'LMD'
    })
    await ctx.addSheets.execute({
      coursePackId: mlPack.id,
      category: 'td',
      items: [{ title: 'TD 01', file: pdf('td01.pdf') }]
    })

    await ctx.createPack.execute({
      universityId: oran.id,
      materialId: emptyMat.id,
      semester: 'S5',
      academicYear: '2024/2025',
      language: 'FR',
      track: null
    })

    const discoveryRes = await ctx.app.request('/api/discovery')
    expect(discoveryRes.status).toBe(200)
    const discovery = (await discoveryRes.json()) as PublicDiscoveryResponseDto
    expect(discovery.totals).toEqual({ exams: 1, coursePacks: 1, universities: 1, materials: 1 })
    expect(discovery.activeUniversities.map((u) => u.name)).toEqual(['USTHB'])

    const searchRes = await ctx.app.request('/api/search?q=USTHB+S7')
    expect(searchRes.status).toBe(200)
    const search = (await searchRes.json()) as PublicSearchResponseDto
    expect(search.coursePacks[0]).toMatchObject({
      materialName: 'Machine Learning',
      semester: 'S7'
    })

    const materialSearch = (await (
      await ctx.app.request('/api/search?q=Machine+Learning')
    ).json()) as PublicSearchResponseDto
    expect(materialSearch.materials.map((m) => m.slug)).toEqual(['machine-learning'])
  })

  async function seedAliasTargets() {
    const ctx = buildTestApp(pg, tempStorageDir)
    const usthb = await ctx.createCategory.execute({ kind: 'universities', name: 'USTHB' })
    const ai = await ctx.createCategory.execute({
      kind: 'specialties',
      name: 'Artificial Intelligence'
    })
    const algo = await ctx.createCategory.execute({
      kind: 'materials',
      name: 'Algorithms & Complexity'
    })

    await ctx.publishExam.execute({
      universityId: usthb.id,
      specialtyId: ai.id,
      year: 2025,
      coeff: 3,
      language: 'FR',
      materialIds: [algo.id],
      file: pdf('usthb-algo-2025.pdf')
    })
    const pack = await ctx.createPack.execute({
      universityId: usthb.id,
      materialId: algo.id,
      semester: 'S3',
      academicYear: '2024/2025',
      language: 'FR',
      track: 'LMD'
    })
    await ctx.addSheets.execute({
      coursePackId: pack.id,
      category: 'cours',
      items: [{ title: 'Cours 01', file: pdf('cours01.pdf') }]
    })

    return { ctx, usthb, algo }
  }

  async function attachAliases() {
    const { ctx, usthb, algo } = await seedAliasTargets()
    // Attach bilingual & shorthand aliases via admin PATCH route (with intentional duplicates)
    const patchUni = await ctx.app.request(`/api/admin/categories/universities/${usthb.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'USTHB',
        aliases: ['Bab Ezzouar', ' bab ezzouar ', 'Houari Boumediene']
      })
    })
    expect(patchUni.status).toBe(200)
    expect(((await patchUni.json()) as CategoryItemDto).aliases).toEqual([
      'Bab Ezzouar',
      'Houari Boumediene'
    ])

    const patchMat = await ctx.app.request(`/api/admin/categories/materials/${algo.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Algorithms & Complexity',
        aliases: ['algo', 'algorithmique', 'complexité', 'الخوارزميات']
      })
    })
    expect(patchMat.status).toBe(200)

    return { ctx, algo }
  }

  it('resolves combined and multilingual aliases across search and archive routes', async () => {
    const { ctx } = await attachAliases()
    // Global search matches combined university + material aliases (FR, EN, AR, accent-insensitive)
    const combined = (await (
      await ctx.app.request('/api/search?q=bab+ezzouar+complexite')
    ).json()) as PublicSearchResponseDto
    expect(combined.exams).toHaveLength(1)
    expect(combined.coursePacks).toHaveLength(1)

    const arabic = (await (
      await ctx.app.request(`/api/search?q=${encodeURIComponent('الخوارزميات')}`)
    ).json()) as PublicSearchResponseDto
    expect(arabic.materials.map((m) => m.name)).toEqual(['Algorithms & Complexity'])

    // Archive query endpoints also resolve aliases seamlessly
    const examsByAlias = (await (
      await ctx.app.request('/api/exams?query=algo')
    ).json()) as PublicExamListResponseDto
    expect(examsByAlias.items).toHaveLength(1)

    const coursesByAlias = (await (
      await ctx.app.request('/api/courses?query=Bab+Ezzouar')
    ).json()) as PublicCoursePackListResponseDto
    expect(coursesByAlias.items).toHaveLength(1)

    const materialsByAlias = (await (
      await ctx.app.request('/api/materials?query=algorithmique')
    ).json()) as PublicMaterialListResponseDto
    expect(materialsByAlias.items.map((m) => m.name)).toEqual(['Algorithms & Complexity'])
  })
  it('drops removed aliases while keeping canonical prefix matches', async () => {
    const { ctx, algo } = await attachAliases()
    const removeAlias = await ctx.app.request(`/api/admin/categories/materials/${algo.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Algorithms & Complexity',
        aliases: ['algorithmique']
      })
    })
    expect(removeAlias.status).toBe(200)

    const afterRemoval = (await (
      await ctx.app.request('/api/search?q=algo')
    ).json()) as PublicSearchResponseDto
    // "algo" is still a prefix of "Algorithms" / "algorithmique" - verify removing "complexité" stops matching it!
    expect(afterRemoval.materials).toHaveLength(1)

    const removedComplexite = (await (
      await ctx.app.request('/api/search?q=complexite')
    ).json()) as PublicSearchResponseDto
    expect(removedComplexite.exams).toHaveLength(0)
    expect(removedComplexite.coursePacks).toHaveLength(0)
    expect(removedComplexite.materials).toHaveLength(0)
  })
})
