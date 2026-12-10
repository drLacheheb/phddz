import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import type { PublicMaterialHubResponseDto, PublicMaterialListResponseDto } from 'contracts'
import { Hono } from 'hono'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  AddCourseSheetsUseCase,
  CreateCategoryItemUseCase,
  CreateCoursePackUseCase,
  GetPublicMaterialHubUseCase,
  ListPublicMaterialsUseCase,
  PublishExamPaperUseCase
} from '../../src/application/use-cases'
import { LocalFileStorageGateway } from '../../src/infrastructure/gateways'
import {
  DrizzleCategoryRepository,
  DrizzleCoursePackRepository,
  DrizzleExamPaperRepository
} from '../../src/infrastructure/repositories'
import { createPublicMaterialsRoutes } from '../../src/presentation/http/routes/public/materials.routes'
import { createTestPostgres, type TestPostgresInstance } from './createTestDatabase'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')
const pdf = (fileName: string) => ({ fileName, mimeType: 'application/pdf', bytes: SAMPLE_PDF })

function buildMaterialsTestContext(pg: TestPostgresInstance, storageDir: string) {
  const storage = new LocalFileStorageGateway(storageDir)
  const categoryRepo = new DrizzleCategoryRepository(pg.db)
  const examRepo = new DrizzleExamPaperRepository(pg.db)
  const courseRepo = new DrizzleCoursePackRepository(pg.db)

  const app = new Hono()
  app.route(
    '/api/materials',
    createPublicMaterialsRoutes({
      listPublicMaterialsUseCase: new ListPublicMaterialsUseCase(
        categoryRepo,
        examRepo,
        courseRepo
      ),
      getPublicMaterialHubUseCase: new GetPublicMaterialHubUseCase(
        categoryRepo,
        examRepo,
        courseRepo
      )
    })
  )

  return {
    app,
    createCategory: new CreateCategoryItemUseCase(categoryRepo),
    publishExam: new PublishExamPaperUseCase(examRepo, categoryRepo, storage),
    createPack: new CreateCoursePackUseCase(courseRepo, categoryRepo),
    addSheets: new AddCourseSheetsUseCase(courseRepo, storage)
  }
}

async function seedArchive(ctx: ReturnType<typeof buildMaterialsTestContext>) {
  const usthb = await ctx.createCategory.execute({ kind: 'universities', name: 'USTHB' })
  const ai = await ctx.createCategory.execute({
    kind: 'specialties',
    name: 'Artificial Intelligence'
  })
  const ml = await ctx.createCategory.execute({ kind: 'materials', name: 'Machine Learning' })
  const comp = await ctx.createCategory.execute({ kind: 'materials', name: 'Compilation' })
  const empty = await ctx.createCategory.execute({ kind: 'materials', name: 'Hidden Empty' })

  await ctx.publishExam.execute({
    universityId: usthb.id,
    specialtyId: ai.id,
    year: 2025,
    coeff: 3,
    language: 'FR',
    materialIds: [ml.id],
    file: pdf('ai.pdf')
  })

  const packInput = {
    universityId: usthb.id,
    semester: 'S5' as const,
    academicYear: '2024/2025',
    language: 'FR' as const,
    track: null
  }
  const compPack = await ctx.createPack.execute({ ...packInput, materialId: comp.id })
  await ctx.createPack.execute({ ...packInput, materialId: empty.id })
  await ctx.addSheets.execute({
    coursePackId: compPack.id,
    category: 'td',
    items: [{ title: 'TD 01', file: pdf('td01.pdf') }]
  })
}

describe('Public Materials HTTP routes (PGlite integration)', () => {
  let pg: TestPostgresInstance
  let tempStorageDir = ''

  beforeAll(async () => {
    pg = await createTestPostgres()
  })

  beforeEach(async () => {
    await pg.reset()
    tempStorageDir = await mkdtemp(path.join(os.tmpdir(), 'phddz-pub-materials-'))
  })

  afterEach(async () => {
    if (tempStorageDir) {
      await rm(tempStorageDir, { recursive: true, force: true })
    }
  })

  afterAll(async () => {
    await pg.close()
  })

  it('lists populated materials, filters by scope, serves hubs, and hides unused materials', async () => {
    const ctx = buildMaterialsTestContext(pg, tempStorageDir)
    await seedArchive(ctx)

    const listRes = await ctx.app.request('/api/materials')
    expect(listRes.status).toBe(200)
    const list = (await listRes.json()) as PublicMaterialListResponseDto
    expect(list.items.map((item) => item.slug)).toEqual(['compilation', 'machine-learning'])
    expect(list.totalMaterials).toBe(2)

    const examsOnly = (await (
      await ctx.app.request('/api/materials?only=exams')
    ).json()) as PublicMaterialListResponseDto
    expect(examsOnly.items.map((item) => item.name)).toEqual(['Machine Learning'])

    const invalidRes = await ctx.app.request('/api/materials?only=unknown')
    expect(invalidRes.status).toBe(400)

    const hubRes = await ctx.app.request('/api/materials/machine-learning')
    expect(hubRes.status).toBe(200)
    const hub = (await hubRes.json()) as PublicMaterialHubResponseDto
    expect(hub.material).toMatchObject({ name: 'Machine Learning', examCount: 1 })
    expect(hub.exams).toHaveLength(1)
    expect(hub.coursePacks).toHaveLength(0)

    expect((await ctx.app.request('/api/materials/hidden-empty')).status).toBe(404)
    expect((await ctx.app.request('/api/materials/does-not-exist')).status).toBe(404)
  })
})
