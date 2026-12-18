import { mkdtemp, readdir, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import type { CoursePackDetailDto, CoursePackDto, CourseSheetDto } from 'contracts'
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
  ListCategoriesUseCase,
  ListCoursePacksUseCase,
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
import { createTestPostgres, type TestPostgresInstance } from './createTestDatabase'

const SAMPLE_PDF_A = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<< /A 1 >>\nendobj\n%%EOF')
const SAMPLE_PDF_B = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<< /B 2222 >>\nendobj\n%%EOF')

function buildTestApp(pg: TestPostgresInstance, storageDir: string): Hono {
  const storage = new LocalFileStorageGateway(storageDir)
  const categoryRepo = new DrizzleCategoryRepository(pg.db)
  const courseRepo = new DrizzleCoursePackRepository(pg.db)

  const app = new Hono()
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

async function patchJson(app: Hono, url: string, body: unknown): Promise<Response> {
  return app.request(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
}

async function countStoredPublishedFiles(storageDir: string): Promise<number> {
  try {
    const entries = await readdir(path.join(storageDir, 'published'))
    return entries.length
  } catch {
    return 0
  }
}

describe('Admin Course Packs HTTP routes (PGlite integration)', () => {
  let pg: TestPostgresInstance
  let tempStorageDir = ''

  beforeAll(async () => {
    pg = await createTestPostgres()
  })

  beforeEach(async () => {
    await pg.reset()
    tempStorageDir = await mkdtemp(path.join(os.tmpdir(), 'phddz-courses-int-'))
  })

  afterEach(async () => {
    if (tempStorageDir) {
      await rm(tempStorageDir, { recursive: true, force: true })
    }
  })

  afterAll(async () => {
    await pg.close()
  })

  async function createPack() {
    const app = buildTestApp(pg, tempStorageDir)
    const uni = (await (
      await postJson(app, '/api/admin/categories/universities', { name: 'USTHB' })
    ).json()) as { id: string }
    const mat = (await (
      await postJson(app, '/api/admin/categories/materials', { name: 'Compilation' })
    ).json()) as { id: string }

    const createRes = await postJson(app, '/api/admin/courses', {
      universityId: uni.id,
      materialId: mat.id,
      semester: 'S5',
      academicYear: '2024/2025',
      language: 'FR',
      track: 'LMD'
    })
    expect(createRes.status).toBe(201)
    const pack = (await createRes.json()) as CoursePackDetailDto

    return { app, pack, uni }
  }

  async function uploadTutorials(app: Hono, pack: CoursePackDetailDto) {
    // Upload two TD PDFs in order
    const uploadForm = new FormData()
    uploadForm.set('category', 'td')
    uploadForm.append(
      'files',
      new File([SAMPLE_PDF_A], 'TD_01_Lexical.pdf', { type: 'application/pdf' })
    )
    uploadForm.append(
      'files',
      new File([SAMPLE_PDF_A], 'TD_02_Parsing.pdf', { type: 'application/pdf' })
    )

    const uploadRes = await app.request(`/api/admin/courses/${pack.id}/sheets`, {
      method: 'POST',
      body: uploadForm
    })
    expect(uploadRes.status).toBe(201)
    const uploaded = (await uploadRes.json()) as { items: CourseSheetDto[] }
    expect(uploaded.items.map((item) => item.title)).toEqual(['TD 01 Lexical', 'TD 02 Parsing'])
    expect(await countStoredPublishedFiles(tempStorageDir)).toBe(2)

    const [firstSheet, secondSheet] = uploaded.items
    if (!firstSheet || !secondSheet) {
      throw new Error('Expected two uploaded sheets')
    }

    return { firstSheet, secondSheet }
  }

  it('orders sheets and streams a replacement under its new name', async () => {
    const { app, pack } = await createPack()
    const { firstSheet, secondSheet } = await uploadTutorials(app, pack)
    // Reorder sheets
    const reorderRes = await patchJson(app, `/api/admin/courses/${pack.id}/sheets/reorder`, {
      category: 'td',
      sheetIds: [secondSheet.id, firstSheet.id]
    })
    expect(reorderRes.status).toBe(200)
    const reordered = (await reorderRes.json()) as { items: CourseSheetDto[] }
    expect(reordered.items.map((item) => item.id)).toEqual([secondSheet.id, firstSheet.id])

    // Rename & replace PDF on firstSheet
    const replaceForm = new FormData()
    replaceForm.set('title', 'TD 01: Lexical Analysis')
    replaceForm.set(
      'file',
      new File([SAMPLE_PDF_B], 'replacement.pdf', { type: 'application/pdf' })
    )
    const replaceRes = await app.request(`/api/admin/courses/${pack.id}/sheets/${firstSheet.id}`, {
      method: 'PATCH',
      body: replaceForm
    })
    expect(replaceRes.status).toBe(200)
    const replaced = (await replaceRes.json()) as CourseSheetDto
    expect(replaced.title).toBe('TD 01: Lexical Analysis')
    expect(replaced.fileSizeBytes).toBe(SAMPLE_PDF_B.byteLength)
    expect(await countStoredPublishedFiles(tempStorageDir)).toBe(2)

    // Stream file inline & attachment
    const fileRes = await app.request(
      `/api/admin/courses/${pack.id}/sheets/${firstSheet.id}/file?download=1`
    )
    expect(fileRes.status).toBe(200)
    expect(fileRes.headers.get('content-disposition')).toBe(
      'attachment; filename="USTHB_S5_Compilation_TD-01-Lexical-Analysis.pdf"; filename*=UTF-8\'\'USTHB_S5_Compilation_TD-01-Lexical-Analysis.pdf'
    )
    expect(fileRes.headers.get('cache-control')).toBe('private, no-cache')
    expect(fileRes.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(fileRes.headers.get('accept-ranges')).toBe('bytes')
  })
  it('protects linked categories until pack deletion and removes both files', async () => {
    const { app, pack, uni } = await createPack()
    await uploadTutorials(app, pack)
    // Linked university and material cannot be deleted while referenced by a course pack
    const blockedUniDelete = await app.request(`/api/admin/categories/universities/${uni.id}`, {
      method: 'DELETE'
    })
    expect(blockedUniDelete.status).toBe(409)

    // Filter packs by query & semester
    const listRes = await app.request('/api/admin/courses?semester=S5&query=compilation')
    const listed = (await listRes.json()) as { items: CoursePackDto[] }
    expect(listed.items).toHaveLength(1)
    expect(listed.items[0]?.counts.td).toBe(2)

    // Delete entire pack and confirm all PDFs are removed from disk
    const deletePackRes = await app.request(`/api/admin/courses/${pack.id}`, { method: 'DELETE' })
    expect(deletePackRes.status).toBe(200)
    expect(await countStoredPublishedFiles(tempStorageDir)).toBe(0)

    const allowedUniDelete = await app.request(`/api/admin/categories/universities/${uni.id}`, {
      method: 'DELETE'
    })
    expect(allowedUniDelete.status).toBe(200)
  })
  it('rejects non-PDF sheet uploads with 400 and leaves storage empty', async () => {
    const app = buildTestApp(pg, tempStorageDir)
    const uni = (await (
      await postJson(app, '/api/admin/categories/universities', { name: 'USTHB' })
    ).json()) as { id: string }
    const mat = (await (
      await postJson(app, '/api/admin/categories/materials', { name: 'Databases' })
    ).json()) as { id: string }

    const pack = (await (
      await postJson(app, '/api/admin/courses', {
        universityId: uni.id,
        materialId: mat.id,
        semester: 'S4',
        academicYear: '2024/2025',
        language: 'FR',
        track: 'LMD'
      })
    ).json()) as CoursePackDetailDto

    const badForm = new FormData()
    badForm.set('category', 'tp')
    badForm.append('files', new File(['not a pdf'], 'fake.pdf', { type: 'application/pdf' }))

    const response = await app.request(`/api/admin/courses/${pack.id}/sheets`, {
      method: 'POST',
      body: badForm
    })

    expect(response.status).toBe(400)
    expect(await countStoredPublishedFiles(tempStorageDir)).toBe(0)
  })
})
