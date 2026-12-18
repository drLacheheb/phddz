import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import type { CoursePackDetailDto, PublicCoursePackListResponseDto } from 'contracts'
import { Hono } from 'hono'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  AddCourseSheetsUseCase,
  CreateCategoryItemUseCase,
  CreateCoursePackUseCase,
  DeleteCategoryItemUseCase,
  DeleteCoursePackUseCase,
  DeleteCourseSheetUseCase,
  GetCoursePackUseCase,
  GetCourseSheetFileUseCase,
  GetPublicCoursePackUseCase,
  ListCategoriesUseCase,
  ListCoursePacksUseCase,
  ListPublicCoursePacksUseCase,
  RenameCategoryItemUseCase,
  ReorderCourseSheetsUseCase,
  UpdateCoursePackUseCase,
  UpdateCourseSheetUseCase
} from '../../src/application/use-cases'
import { LocalFileStorageGateway } from '../../src/infrastructure/gateways'
import {
  DrizzleCategoryRepository,
  DrizzleCoursePackRepository
} from '../../src/infrastructure/repositories'
import { createRequireAdminMiddleware } from '../../src/presentation/http/middlewares/require-admin'
import { createAdminCategoriesRoutes } from '../../src/presentation/http/routes/admin/categories.routes'
import { createAdminCoursesRoutes } from '../../src/presentation/http/routes/admin/courses.routes'
import { createPublicCoursesRoutes } from '../../src/presentation/http/routes/public/courses.routes'
import { createTestPostgres, type TestPostgresInstance } from './createTestDatabase'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')

function mountCourses(
  app: Hono,
  courseRepo: DrizzleCoursePackRepository,
  storage: LocalFileStorageGateway
) {
  app.route(
    '/api/courses',
    createPublicCoursesRoutes({
      listPublicCoursePacksUseCase: new ListPublicCoursePacksUseCase(courseRepo),
      getPublicCoursePackUseCase: new GetPublicCoursePackUseCase(courseRepo),
      getCourseSheetFileUseCase: new GetCourseSheetFileUseCase(courseRepo, storage)
    })
  )
}

function buildTestApp(pg: TestPostgresInstance, storageDir: string): Hono {
  const storage = new LocalFileStorageGateway(storageDir)
  const categoryRepo = new DrizzleCategoryRepository(pg.db)
  const courseRepo = new DrizzleCoursePackRepository(pg.db)

  const app = new Hono()

  mountCourses(app, courseRepo, storage)
  app.use(
    '/api/admin/*',
    createRequireAdminMiddleware(() =>
      Promise.resolve({ user: { id: 'admin-1', email: 'admin@phddz.org', role: 'admin' } })
    )
  )
  app.route(
    '/api/admin/categories',
    createAdminCategoriesRoutes({
      listCategoriesUseCase: new ListCategoriesUseCase(categoryRepo),
      createCategoryItemUseCase: new CreateCategoryItemUseCase(categoryRepo),
      renameCategoryItemUseCase: new RenameCategoryItemUseCase(categoryRepo),
      deleteCategoryItemUseCase: new DeleteCategoryItemUseCase(categoryRepo)
    })
  )
  app.route(
    '/api/admin/courses',
    createAdminCoursesRoutes({
      listCoursePacksUseCase: new ListCoursePacksUseCase(courseRepo),
      getCoursePackUseCase: new GetCoursePackUseCase(courseRepo),
      createCoursePackUseCase: new CreateCoursePackUseCase(courseRepo, categoryRepo),
      updateCoursePackUseCase: new UpdateCoursePackUseCase(courseRepo, categoryRepo),
      deleteCoursePackUseCase: new DeleteCoursePackUseCase(courseRepo, storage),
      addCourseSheetsUseCase: new AddCourseSheetsUseCase(courseRepo, storage),
      updateCourseSheetUseCase: new UpdateCourseSheetUseCase(courseRepo, storage),
      reorderCourseSheetsUseCase: new ReorderCourseSheetsUseCase(courseRepo),
      deleteCourseSheetUseCase: new DeleteCourseSheetUseCase(courseRepo, storage),
      getCourseSheetFileUseCase: new GetCourseSheetFileUseCase(courseRepo, storage)
    })
  )
  return app
}

async function postJson(app: Hono, url: string, body: unknown): Promise<Response> {
  return app.request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
}

async function uploadSheet(
  app: Hono,
  packId: string,
  input: { category: 'cours' | 'td' | 'tp'; title: string; fileName: string }
): Promise<void> {
  const form = new FormData()
  form.set('category', input.category)
  form.set('title', input.title)
  form.append('files', new File([SAMPLE_PDF], input.fileName, { type: 'application/pdf' }))
  const res = await app.request(`/api/admin/courses/${packId}/sheets`, {
    method: 'POST',
    body: form
  })
  expect(res.status).toBe(201)
}

describe('Public Course Packs HTTP routes (PGlite integration)', () => {
  let pg: TestPostgresInstance
  let tempStorageDir = ''

  beforeAll(async () => {
    pg = await createTestPostgres()
  })

  beforeEach(async () => {
    await pg.reset()
    tempStorageDir = await mkdtemp(path.join(os.tmpdir(), 'phddz-pub-courses-'))
  })

  afterEach(async () => {
    if (tempStorageDir) {
      await rm(tempStorageDir, { recursive: true, force: true })
    }
  })

  afterAll(async () => {
    await pg.close()
  })

  async function createPacks(app: Hono) {
    const usthb = (await (
      await postJson(app, '/api/admin/categories/universities', { name: 'USTHB' })
    ).json()) as { id: string }
    const oran = (await (
      await postJson(app, '/api/admin/categories/universities', { name: 'Oran 1' })
    ).json()) as { id: string }
    const comp = (await (
      await postJson(app, '/api/admin/categories/materials', { name: 'Compilation' })
    ).json()) as { id: string }
    const db = (await (
      await postJson(app, '/api/admin/categories/materials', { name: 'Databases' })
    ).json()) as { id: string }

    const populatedPack = (await (
      await postJson(app, '/api/admin/courses', {
        universityId: usthb.id,
        materialId: comp.id,
        semester: 'S5',
        academicYear: '2024/2025',
        language: 'FR',
        track: 'LMD'
      })
    ).json()) as CoursePackDetailDto

    const emptyPack = (await (
      await postJson(app, '/api/admin/courses', {
        universityId: oran.id,
        materialId: db.id,
        semester: 'S5',
        academicYear: '2024/2025',
        language: 'FR',
        track: null
      })
    ).json()) as CoursePackDetailDto

    return { populatedPack, emptyPack }
  }

  async function seedCourses() {
    const app = buildTestApp(pg, tempStorageDir)

    const { populatedPack, emptyPack } = await createPacks(app)
    await uploadSheet(app, populatedPack.id, {
      category: 'td',
      title: 'TD 01: Lexical Analysis',
      fileName: 'td01.pdf'
    })
    await uploadSheet(app, populatedPack.id, {
      category: 'tp',
      title: 'TP 01: Flex',
      fileName: 'tp01.pdf'
    })

    return { app, populatedPack, emptyPack }
  }

  it('excludes empty packs from filtered listings and detail routes', async () => {
    const { app, populatedPack, emptyPack } = await seedCourses()
    const listRes = await app.request('/api/courses')
    expect(listRes.status).toBe(200)
    const listBody = (await listRes.json()) as PublicCoursePackListResponseDto
    expect(listBody.items.map((item) => item.id)).toEqual([populatedPack.id])
    expect(listBody.facets.universities.map((u) => u.name)).toEqual(['USTHB'])

    const filteredRes = await app.request('/api/courses?semester=S5&has=tp')
    const filteredBody = (await filteredRes.json()) as PublicCoursePackListResponseDto
    expect(filteredBody.items.map((item) => item.id)).toEqual([populatedPack.id])

    const emptyFilteredRes = await app.request('/api/courses?semester=S5&has=cours')
    const emptyFilteredBody = (await emptyFilteredRes.json()) as PublicCoursePackListResponseDto
    expect(emptyFilteredBody.items).toHaveLength(0)

    const emptyDetailRes = await app.request(`/api/courses/${emptyPack.id}`)
    expect(emptyDetailRes.status).toBe(404)
  })
  it('serves public sheet downloads, conditional requests and ranges', async () => {
    const { app, populatedPack } = await seedCourses()
    const detailRes = await app.request(`/api/courses/${populatedPack.id}`)
    expect(detailRes.status).toBe(200)
    const detailBody = (await detailRes.json()) as CoursePackDetailDto
    const tdSheet = detailBody.sheets.find((sheet) => sheet.category === 'td')
    if (!tdSheet) {
      throw new Error('Expected TD sheet in detail response')
    }

    expect(tdSheet.id).toMatch(/^[a-z0-9]{10}$/)

    const fileRes = await app.request(
      `/api/courses/${populatedPack.id}/sheets/${tdSheet.id}/file?download=1`
    )
    expect(fileRes.status).toBe(200)
    expect(fileRes.headers.get('content-disposition')).toBe(
      'attachment; filename="USTHB_S5_Compilation_TD-01-Lexical-Analysis.pdf"; filename*=UTF-8\'\'USTHB_S5_Compilation_TD-01-Lexical-Analysis.pdf'
    )
    expect(fileRes.headers.get('accept-ranges')).toBe('bytes')
    const etag = fileRes.headers.get('etag')
    expect(etag).toMatch(/^"[0-9a-f]{32}"$/)

    const notModifiedRes = await app.request(
      `/api/courses/${populatedPack.id}/sheets/${tdSheet.id}/file`,
      { headers: { 'If-None-Match': etag ?? '' } }
    )
    expect(notModifiedRes.status).toBe(304)

    const partialRes = await app.request(
      `/api/courses/${populatedPack.id}/sheets/${tdSheet.id}/file`,
      { headers: { Range: 'bytes=0-3' } }
    )
    expect(partialRes.status).toBe(206)
    expect(await partialRes.text()).toBe('%PDF')
  })
})
