import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { Hono } from 'hono'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  CompleteInitialSetupUseCase,
  CreateCategoryItemUseCase,
  DeleteCategoryItemUseCase,
  DeleteExamPaperUseCase,
  GetExamPaperFileUseCase,
  GetSetupStatusUseCase,
  ListCategoriesUseCase,
  ListExamPapersUseCase,
  PublishExamPaperUseCase,
  RenameCategoryItemUseCase,
  UpdateExamPaperUseCase
} from '../../src/application/use-cases'
import {
  BetterAuthPasswordHasher,
  LocalFileStorageGateway
} from '../../src/infrastructure/gateways'
import {
  DrizzleAdminSetupRepository,
  DrizzleCategoryRepository,
  DrizzleExamPaperRepository
} from '../../src/infrastructure/repositories'
import { createRequireAdminMiddleware } from '../../src/presentation/http/middlewares/require-admin'
import { createAdminCategoriesRoutes } from '../../src/presentation/http/routes/admin/categories.routes'
import { createAdminExamsRoutes } from '../../src/presentation/http/routes/admin/exams.routes'
import { createSetupRoutes } from '../../src/presentation/http/routes/setup.routes'
import { createTestPostgres, type TestPostgresInstance } from './createTestDatabase'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')

function mountSetup(app: Hono, pg: TestPostgresInstance) {
  const passwordHasher = new BetterAuthPasswordHasher()
  const setupRepo = new DrizzleAdminSetupRepository(pg.db)

  app.route(
    '/api/setup',
    createSetupRoutes({
      getSetupStatusUseCase: new GetSetupStatusUseCase(setupRepo),
      completeInitialSetupUseCase: new CompleteInitialSetupUseCase(setupRepo, passwordHasher)
    })
  )
}

function buildTestApp(pg: TestPostgresInstance, storageDir: string): Hono {
  const storage = new LocalFileStorageGateway(storageDir)

  const categoryRepo = new DrizzleCategoryRepository(pg.db)
  const examRepo = new DrizzleExamPaperRepository(pg.db)

  const app = new Hono()

  mountSetup(app, pg)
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
    '/api/admin/exams',
    createAdminExamsRoutes({
      listExamPapersUseCase: new ListExamPapersUseCase(examRepo),
      publishExamPaperUseCase: new PublishExamPaperUseCase(examRepo, categoryRepo, storage),
      updateExamPaperUseCase: new UpdateExamPaperUseCase(examRepo, categoryRepo, storage),
      deleteExamPaperUseCase: new DeleteExamPaperUseCase(examRepo, storage),
      getExamPaperFileUseCase: new GetExamPaperFileUseCase(examRepo, storage)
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

describe('Admin & Setup HTTP routes (PGlite integration)', () => {
  let pg: TestPostgresInstance
  let tempStorageDir = ''

  beforeAll(async () => {
    pg = await createTestPostgres()
  })

  beforeEach(async () => {
    await pg.reset()
    tempStorageDir = await mkdtemp(path.join(os.tmpdir(), 'phddz-http-int-'))
  })

  afterEach(async () => {
    if (tempStorageDir) {
      await rm(tempStorageDir, { recursive: true, force: true })
    }
  })

  afterAll(async () => {
    await pg.close()
  })

  it('completes initial setup once and returns 409 on any subsequent attempt', async () => {
    const app = buildTestApp(pg, tempStorageDir)

    const initialStatus = await app.request('/api/setup/status')
    expect(await initialStatus.json()).toEqual({ needsSetup: true })

    const created = await postJson(app, '/api/setup/admin', {
      name: 'Admin User',
      email: 'admin@phddz.org',
      password: 'strongpassword123'
    })
    expect(created.status).toBe(201)

    const locked = await postJson(app, '/api/setup/admin', {
      name: 'Second User',
      email: 'second@phddz.org',
      password: 'strongpassword123'
    })
    expect(locked.status).toBe(409)
  })

  it('publishes, streams inline and attachment PDFs, blocks linked category deletes, and deletes cleanly', async () => {
    const app = buildTestApp(pg, tempStorageDir)
    const uni = (await (
      await postJson(app, '/api/admin/categories/universities', { name: 'USTHB' })
    ).json()) as { id: string }
    const spec = (await (
      await postJson(app, '/api/admin/categories/specialties', { name: 'Artificial Intelligence' })
    ).json()) as { id: string }
    const mat = (await (
      await postJson(app, '/api/admin/categories/materials', { name: 'Machine Learning' })
    ).json()) as { id: string }

    const form = new FormData()
    form.set('universityId', uni.id)
    form.set('specialtyId', spec.id)
    form.set('year', '2025')
    form.set('coeff', '3')
    form.set('language', 'FR')
    form.set('materialIds', JSON.stringify([mat.id]))
    form.set('file', new File([SAMPLE_PDF], 'exam.pdf', { type: 'application/pdf' }))

    const publishRes = await app.request('/api/admin/exams', { method: 'POST', body: form })
    expect(publishRes.status).toBe(201)
    const exam = (await publishRes.json()) as { id: string; downloadFilename: string }
    expect(exam.downloadFilename).toBe('USTHB_2025_Artificial-Intelligence_Coeff3_FR.pdf')

    const inlineRes = await app.request(`/api/admin/exams/${exam.id}/file`)
    expect(inlineRes.status).toBe(200)
    expect(inlineRes.headers.get('content-disposition')).toContain('inline; filename=')
    expect(inlineRes.headers.get('content-disposition')).toContain("filename*=UTF-8''")
    expect(inlineRes.headers.get('cache-control')).toBe('private, no-cache')
    expect(inlineRes.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(inlineRes.headers.get('accept-ranges')).toBe('bytes')
    const etag = inlineRes.headers.get('etag')
    expect(etag).toMatch(/^"[0-9a-f]{32}"$/)

    const notModifiedRes = await app.request(`/api/admin/exams/${exam.id}/file`, {
      headers: { 'If-None-Match': etag ?? '' }
    })
    expect(notModifiedRes.status).toBe(304)

    const headRes = await app.request(`/api/admin/exams/${exam.id}/file`, { method: 'HEAD' })
    expect(headRes.status).toBe(200)
    expect((await headRes.arrayBuffer()).byteLength).toBe(0)

    const downloadRes = await app.request(`/api/admin/exams/${exam.id}/file?download=1`)
    expect(downloadRes.headers.get('content-disposition')).toContain('attachment; filename=')

    const blockedDelete = await app.request(`/api/admin/categories/universities/${uni.id}`, {
      method: 'DELETE'
    })
    expect(blockedDelete.status).toBe(409)

    const deleteExamRes = await app.request(`/api/admin/exams/${exam.id}`, { method: 'DELETE' })
    expect(deleteExamRes.status).toBe(200)

    const deleteUniRes = await app.request(`/api/admin/categories/universities/${uni.id}`, {
      method: 'DELETE'
    })
    expect(deleteUniRes.status).toBe(200)
  })

  it('rejects out of range years at the HTTP multipart boundary with 400', async () => {
    const app = buildTestApp(pg, tempStorageDir)
    const form = new FormData()
    form.set('universityId', 'u1')
    form.set('specialtyId', 's1')
    form.set('year', '2016')
    form.set('coeff', '3')
    form.set('language', 'FR')
    form.set('materialIds', JSON.stringify(['m1']))
    form.set('file', new File([SAMPLE_PDF], 'exam.pdf', { type: 'application/pdf' }))

    const response = await app.request('/api/admin/exams', { method: 'POST', body: form })

    expect(response.status).toBe(400)
  })
})
