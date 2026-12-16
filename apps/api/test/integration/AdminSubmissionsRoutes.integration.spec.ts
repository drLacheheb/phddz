import { mkdtemp, readdir, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import type {
  AdminSubmissionItemDto,
  AdminSubmissionsListResponseDto,
  PublicSubmissionReceiptDto,
  PurgeSubmissionFilesResponseDto
} from 'contracts'
import { Hono } from 'hono'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  CreateCategoryItemUseCase,
  DeleteExamPaperUseCase,
  DeleteSubmissionUseCase,
  DownloadSubmissionArchiveUseCase,
  GetAdminSubmissionUseCase,
  GetExamPaperFileUseCase,
  GetSubmissionFileUseCase,
  ListAdminSubmissionsUseCase,
  ListExamPapersUseCase,
  PublishExamPaperUseCase,
  PurgeSubmissionFilesUseCase,
  SubmitContributionUseCase,
  UpdateAdminSubmissionUseCase,
  UpdateExamPaperUseCase
} from '../../src/application/use-cases'
import { LocalFileStorageGateway } from '../../src/infrastructure/gateways'
import {
  DrizzleCategoryRepository,
  DrizzleExamPaperRepository,
  DrizzleSubmissionRepository
} from '../../src/infrastructure/repositories'
import { createRequireAdminMiddleware } from '../../src/presentation/http/middlewares/require-admin'
import { createAdminExamsRoutes } from '../../src/presentation/http/routes/admin/exams.routes'
import { createAdminSubmissionsRoutes } from '../../src/presentation/http/routes/admin/submissions.routes'
import { createPublicSubmissionsRoutes } from '../../src/presentation/http/routes/public/submissions.routes'
import { createTestPostgres, type TestPostgresInstance } from './createTestDatabase'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')
const SAMPLE_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00])
const AUTH_HEADER = { 'X-Test-Admin': '1' }

async function listBucketFiles(
  storageDir: string,
  bucket: 'inbox' | 'published'
): Promise<string[]> {
  try {
    return await readdir(path.join(storageDir, bucket))
  } catch {
    return []
  }
}

function buildTestContext(pg: TestPostgresInstance, storageDir: string) {
  const storage = new LocalFileStorageGateway(storageDir)
  const categoryRepo = new DrizzleCategoryRepository(pg.db)
  const examRepo = new DrizzleExamPaperRepository(pg.db)
  const submissionRepo = new DrizzleSubmissionRepository(pg.db)

  const app = new Hono()
  app.route(
    '/api/submissions',
    createPublicSubmissionsRoutes({
      submitContributionUseCase: new SubmitContributionUseCase(submissionRepo, storage)
    })
  )

  app.use(
    '/api/admin/*',
    createRequireAdminMiddleware((headers) =>
      Promise.resolve(
        headers.get('X-Test-Admin') === '1'
          ? { user: { id: 'admin-1', email: 'admin@phddz.org', role: 'admin' } }
          : null
      )
    )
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

  app.route(
    '/api/admin/submissions',
    createAdminSubmissionsRoutes({
      listAdminSubmissionsUseCase: new ListAdminSubmissionsUseCase(submissionRepo),
      getAdminSubmissionUseCase: new GetAdminSubmissionUseCase(submissionRepo),
      updateAdminSubmissionUseCase: new UpdateAdminSubmissionUseCase(submissionRepo),
      getSubmissionFileUseCase: new GetSubmissionFileUseCase(submissionRepo, storage),
      downloadSubmissionArchiveUseCase: new DownloadSubmissionArchiveUseCase(
        submissionRepo,
        storage
      ),
      purgeSubmissionFilesUseCase: new PurgeSubmissionFilesUseCase(submissionRepo, storage),
      deleteSubmissionUseCase: new DeleteSubmissionUseCase(submissionRepo, storage)
    })
  )

  return {
    app,
    createCategory: new CreateCategoryItemUseCase(categoryRepo),
    publishExam: new PublishExamPaperUseCase(examRepo, categoryRepo, storage)
  }
}

async function seedPublishedExam(ctx: ReturnType<typeof buildTestContext>) {
  const uni = await ctx.createCategory.execute({ kind: 'universities', name: 'USTHB Algiers' })
  const spec = await ctx.createCategory.execute({
    kind: 'specialties',
    name: 'Artificial Intelligence'
  })
  const mat = await ctx.createCategory.execute({ kind: 'materials', name: 'Algorithms' })
  return ctx.publishExam.execute({
    universityId: uni.id,
    specialtyId: spec.id,
    year: 2025,
    coeff: 3,
    language: 'FR',
    materialIds: [mat.id],
    file: { fileName: 'exam.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF }
  })
}

async function createSampleSubmission(app: Hono): Promise<PublicSubmissionReceiptDto> {
  const form = new FormData()
  form.append('mode', 'both')
  form.append('contributorName', '@amina_esi')
  form.append('note', 'USTHB 2025 AI scans + https://drive.google.com/drive/folders/usthb2025')
  form.append('files', new File([SAMPLE_PDF], 'USTHB_2025_AI.pdf', { type: 'application/pdf' }))
  form.append('files', new File([SAMPLE_PNG], 'USTHB_2025_Page2.png', { type: 'image/png' }))

  const res = await app.request('/api/submissions', { method: 'POST', body: form })
  expect(res.status).toBe(201)
  return (await res.json()) as PublicSubmissionReceiptDto
}

describe('Admin submissions HTTP routes (PGlite integration)', () => {
  let pg: TestPostgresInstance
  let tempStorageDir = ''

  beforeAll(async () => {
    pg = await createTestPostgres()
  })

  beforeEach(async () => {
    await pg.reset()
    tempStorageDir = await mkdtemp(path.join(os.tmpdir(), 'phddz-admin-submissions-int-'))
  })

  afterEach(async () => {
    if (tempStorageDir) {
      await rm(tempStorageDir, { recursive: true, force: true })
    }
  })

  afterAll(async () => {
    await pg.close()
  })

  it('rejects unauthenticated requests to all admin submission endpoints with 401', async () => {
    const ctx = buildTestContext(pg, tempStorageDir)
    const created = await createSampleSubmission(ctx.app)
    const fileId = created.files[0]?.id ?? 'missing'

    expect((await ctx.app.request('/api/admin/submissions')).status).toBe(401)
    expect((await ctx.app.request(`/api/admin/submissions/${created.id}`)).status).toBe(401)
    expect(
      (await ctx.app.request(`/api/admin/submissions/${created.id}/files/${fileId}`)).status
    ).toBe(401)
    expect(
      (await ctx.app.request(`/api/admin/submissions/${created.id}/files/archive`)).status
    ).toBe(401)
    expect(
      (
        await ctx.app.request(`/api/admin/submissions/${created.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'reviewed' })
        })
      ).status
    ).toBe(401)
    expect(
      (await ctx.app.request(`/api/admin/submissions/${created.id}/files`, { method: 'DELETE' }))
        .status
    ).toBe(401)
    expect(
      (await ctx.app.request(`/api/admin/submissions/${created.id}`, { method: 'DELETE' })).status
    ).toBe(401)
  })

  it('lists, filters, downloads individual & ZIP raw files, and persists status + private notes', async () => {
    const ctx = buildTestContext(pg, tempStorageDir)
    const noteRes = await ctx.app.request('/api/submissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'note', note: 'Constantine 2 Drive folder' })
    })
    expect(noteRes.status).toBe(201)
    const noteReceipt = (await noteRes.json()) as PublicSubmissionReceiptDto

    await new Promise((resolve) => setTimeout(resolve, 10))
    const filesReceipt = await createSampleSubmission(ctx.app)

    const listRes = await ctx.app.request('/api/admin/submissions', { headers: AUTH_HEADER })
    expect(listRes.status).toBe(200)
    const listBody = (await listRes.json()) as AdminSubmissionsListResponseDto
    expect(listBody.items.map((item) => item.id)).toEqual([filesReceipt.id, noteReceipt.id])
    expect(listBody.counts).toEqual({ all: 2, new: 2, reviewed: 0, done: 0, archived: 0 })
    expect(listBody.pagination.totalItems).toBe(2)

    const pagedRes = await ctx.app.request('/api/admin/submissions?page=2&pageSize=1', {
      headers: AUTH_HEADER
    })
    expect(pagedRes.status).toBe(200)
    const pagedBody = (await pagedRes.json()) as AdminSubmissionsListResponseDto
    expect(pagedBody.items.map((item) => item.id)).toEqual([noteReceipt.id])
    expect(pagedBody.pagination).toMatchObject({
      page: 2,
      pageSize: 1,
      totalItems: 2,
      totalPages: 2
    })
    expect(
      (await ctx.app.request('/api/admin/submissions?page=0', { headers: AUTH_HEADER })).status
    ).toBe(400)

    const fileUrl = `/api/admin/submissions/${filesReceipt.id}/files/${filesReceipt.files[0]?.id ?? ''}`
    const fileRes = await ctx.app.request(fileUrl, { headers: AUTH_HEADER })
    expect(fileRes.status).toBe(200)
    expect(fileRes.headers.get('content-type')).toBe('application/pdf')
    expect(fileRes.headers.get('content-disposition')).toBe(
      'attachment; filename="USTHB_2025_AI.pdf"; filename*=UTF-8\'\'USTHB_2025_AI.pdf'
    )
    expect(fileRes.headers.get('content-security-policy')).toBe('sandbox')
    expect(fileRes.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(new Uint8Array(await fileRes.arrayBuffer())).toEqual(SAMPLE_PDF)

    const zipRes = await ctx.app.request(
      `/api/admin/submissions/${filesReceipt.id}/files/archive`,
      { headers: AUTH_HEADER }
    )
    expect(zipRes.status).toBe(200)
    expect(zipRes.headers.get('content-type')).toBe('application/zip')
    expect(zipRes.headers.get('content-security-policy')).toBe('sandbox')
    expect(zipRes.headers.get('content-disposition')).toMatch(
      /^attachment; filename="submission_amina-esi_.*\.zip"; filename\*=UTF-8''submission_amina-esi_.*\.zip$/
    )
    expect(new Uint8Array(await zipRes.arrayBuffer()).slice(0, 4)).toEqual(
      new Uint8Array([0x50, 0x4b, 0x03, 0x04])
    )

    // Update status and internal curator note
    const patchRes = await ctx.app.request(`/api/admin/submissions/${filesReceipt.id}`, {
      method: 'PATCH',
      headers: { ...AUTH_HEADER, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'done', adminNote: 'Verified and formatted for publishing.' })
    })
    expect(patchRes.status).toBe(200)
    const patched = (await patchRes.json()) as AdminSubmissionItemDto
    expect(patched.status).toBe('done')
    expect(patched.adminNote).toBe('Verified and formatted for publishing.')

    // Filter by status & query
    const doneList = await ctx.app.request('/api/admin/submissions?status=done&query=publishing', {
      headers: AUTH_HEADER
    })
    const doneBody = (await doneList.json()) as AdminSubmissionsListResponseDto
    expect(doneBody.items.map((item) => item.id)).toEqual([filesReceipt.id])
    expect(doneBody.counts).toEqual({ all: 2, new: 1, reviewed: 0, done: 1, archived: 0 })

    // Invalid status or empty patch returns 400
    const badPatch = await ctx.app.request(`/api/admin/submissions/${filesReceipt.id}`, {
      method: 'PATCH',
      headers: { ...AUTH_HEADER, 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    })
    expect(badPatch.status).toBe(400)
  })

  it('purges raw inbox files and deletes submissions without ever touching published catalog PDFs (CON-1)', async () => {
    const ctx = buildTestContext(pg, tempStorageDir)
    const publishedExam = await seedPublishedExam(ctx)
    const created = await createSampleSubmission(ctx.app)
    const fileId = created.files[0]?.id ?? ''

    expect(await listBucketFiles(tempStorageDir, 'published')).toHaveLength(1)
    expect(await listBucketFiles(tempStorageDir, 'inbox')).toHaveLength(2)

    const purgeRes = await ctx.app.request(`/api/admin/submissions/${created.id}/files`, {
      method: 'DELETE',
      headers: AUTH_HEADER
    })
    expect(purgeRes.status).toBe(200)
    const purgeBody = (await purgeRes.json()) as PurgeSubmissionFilesResponseDto
    expect(purgeBody.purgedCount).toBe(2)
    expect(purgeBody.submission.fileCount).toBe(0)
    expect(purgeBody.submission.filesPurgedAt).not.toBeNull()

    expect(await listBucketFiles(tempStorageDir, 'inbox')).toHaveLength(0)
    expect(await listBucketFiles(tempStorageDir, 'published')).toHaveLength(1)

    // Purged raw files can no longer be downloaded
    expect(
      (
        await ctx.app.request(`/api/admin/submissions/${created.id}/files/${fileId}`, {
          headers: AUTH_HEADER
        })
      ).status
    ).toBe(404)

    // Published catalog PDF remains 100% intact and downloadable
    const examPdfRes = await ctx.app.request(`/api/admin/exams/${publishedExam.id}/file`, {
      headers: AUTH_HEADER
    })
    expect(examPdfRes.status).toBe(200)
    expect(new Uint8Array(await examPdfRes.arrayBuffer())).toEqual(SAMPLE_PDF)

    // Delete submission entirely
    const deleteRes = await ctx.app.request(`/api/admin/submissions/${created.id}`, {
      method: 'DELETE',
      headers: AUTH_HEADER
    })
    expect(deleteRes.status).toBe(200)
    expect(
      (await ctx.app.request(`/api/admin/submissions/${created.id}`, { headers: AUTH_HEADER }))
        .status
    ).toBe(404)
    expect(await listBucketFiles(tempStorageDir, 'published')).toHaveLength(1)
  })
})
