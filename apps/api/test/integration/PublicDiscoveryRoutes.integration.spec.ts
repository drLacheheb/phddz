import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import type { PublicDiscoveryResponseDto, PublicSearchResponseDto } from 'contracts'
import { Hono } from 'hono'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  AddCourseSheetsUseCase,
  CreateCategoryItemUseCase,
  CreateCoursePackUseCase,
  GetPublicDiscoveryUseCase,
  PublishExamPaperUseCase,
  SearchPublicArchiveUseCase
} from '../../src/application/use-cases'
import { LocalFileStorageGateway } from '../../src/infrastructure/gateways'
import {
  DrizzleCategoryRepository,
  DrizzleCoursePackRepository,
  DrizzleExamPaperRepository
} from '../../src/infrastructure/repositories'
import { createPublicDiscoveryRoutes } from '../../src/presentation/http/routes/public/discovery.routes'
import { createPublicSearchRoutes } from '../../src/presentation/http/routes/public/search.routes'
import { createTestPostgres, type TestPostgresInstance } from './createTestDatabase'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')
const pdf = (fileName: string) => ({ fileName, mimeType: 'application/pdf', bytes: SAMPLE_PDF })

function buildTestApp(pg: TestPostgresInstance, storageDir: string) {
  const storage = new LocalFileStorageGateway(storageDir)
  const categories = new DrizzleCategoryRepository(pg.db)
  const exams = new DrizzleExamPaperRepository(pg.db)
  const packs = new DrizzleCoursePackRepository(pg.db)

  const app = new Hono()
  app.route(
    '/api/discovery',
    createPublicDiscoveryRoutes({
      getPublicDiscoveryUseCase: new GetPublicDiscoveryUseCase(categories, exams, packs)
    })
  )
  app.route(
    '/api/search',
    createPublicSearchRoutes({
      searchPublicArchiveUseCase: new SearchPublicArchiveUseCase(categories, exams, packs)
    })
  )

  return {
    app,
    createCategory: new CreateCategoryItemUseCase(categories),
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
})
