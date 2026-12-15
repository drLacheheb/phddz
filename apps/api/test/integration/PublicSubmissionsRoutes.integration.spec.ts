import { mkdtemp, readdir, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import type { PublicSubmissionReceiptDto } from 'contracts'
import { Hono } from 'hono'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  GetCourseSheetFileUseCase,
  GetExamPaperFileUseCase,
  GetPublicCoursePackUseCase,
  GetPublicDiscoveryUseCase,
  GetPublicExamPaperUseCase,
  GetPublicMaterialHubUseCase,
  ListPublicCoursePacksUseCase,
  ListPublicExamPapersUseCase,
  ListPublicMaterialsUseCase,
  SearchPublicArchiveUseCase,
  SubmitContributionUseCase
} from '../../src/application/use-cases'
import { LocalFileStorageGateway } from '../../src/infrastructure/gateways'
import {
  DrizzleCategoryRepository,
  DrizzleCoursePackRepository,
  DrizzleExamPaperRepository,
  DrizzleSubmissionRepository
} from '../../src/infrastructure/repositories'
import type { SubmissionRateLimitOptions } from '../../src/presentation/http/middlewares/submission-rate-limit'
import { createPublicCoursesRoutes } from '../../src/presentation/http/routes/public/courses.routes'
import { createPublicDiscoveryRoutes } from '../../src/presentation/http/routes/public/discovery.routes'
import { createPublicExamsRoutes } from '../../src/presentation/http/routes/public/exams.routes'
import { createPublicMaterialsRoutes } from '../../src/presentation/http/routes/public/materials.routes'
import { createPublicSearchRoutes } from '../../src/presentation/http/routes/public/search.routes'
import { createPublicSubmissionsRoutes } from '../../src/presentation/http/routes/public/submissions.routes'
import { createTestPostgres, type TestPostgresInstance } from './createTestDatabase'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')
const SAMPLE_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00])
const SAMPLE_ZIP = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00])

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

function postSingleFile(app: Hono, file: File, mode = 'files') {
  const form = new FormData()
  form.append('mode', mode)
  form.append('files', file)
  return app.request('/api/submissions', { method: 'POST', body: form })
}

function buildTestContext(
  pg: TestPostgresInstance,
  storageDir: string,
  rateLimit?: SubmissionRateLimitOptions
) {
  const storage = new LocalFileStorageGateway(storageDir)
  const categoryRepo = new DrizzleCategoryRepository(pg.db)
  const examRepo = new DrizzleExamPaperRepository(pg.db)
  const courseRepo = new DrizzleCoursePackRepository(pg.db)
  const submissionRepo = new DrizzleSubmissionRepository(pg.db)
  const submitContributionUseCase = new SubmitContributionUseCase(submissionRepo, storage)

  const app = new Hono()
  app.route(
    '/api/submissions',
    createPublicSubmissionsRoutes({
      submitContributionUseCase,
      ...(rateLimit ? { rateLimit } : {})
    })
  )
  app.route(
    '/api/exams',
    createPublicExamsRoutes({
      listPublicExamPapersUseCase: new ListPublicExamPapersUseCase(examRepo),
      getPublicExamPaperUseCase: new GetPublicExamPaperUseCase(examRepo),
      getExamPaperFileUseCase: new GetExamPaperFileUseCase(examRepo, storage)
    })
  )
  app.route(
    '/api/courses',
    createPublicCoursesRoutes({
      listPublicCoursePacksUseCase: new ListPublicCoursePacksUseCase(courseRepo),
      getPublicCoursePackUseCase: new GetPublicCoursePackUseCase(courseRepo),
      getCourseSheetFileUseCase: new GetCourseSheetFileUseCase(courseRepo, storage)
    })
  )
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
  app.route(
    '/api/discovery',
    createPublicDiscoveryRoutes({
      getPublicDiscoveryUseCase: new GetPublicDiscoveryUseCase(categoryRepo, examRepo, courseRepo)
    })
  )
  app.route(
    '/api/search',
    createPublicSearchRoutes({
      searchPublicArchiveUseCase: new SearchPublicArchiveUseCase(categoryRepo, examRepo, courseRepo)
    })
  )

  return { app, submissionRepo }
}

describe('Public submissions HTTP routes (PGlite integration)', () => {
  let pg: TestPostgresInstance
  let tempStorageDir = ''

  beforeAll(async () => {
    pg = await createTestPostgres()
  })

  beforeEach(async () => {
    await pg.reset()
    tempStorageDir = await mkdtemp(path.join(os.tmpdir(), 'phddz-submissions-int-'))
  })

  afterEach(async () => {
    if (tempStorageDir) {
      await rm(tempStorageDir, { recursive: true, force: true })
    }
  })

  afterAll(async () => {
    await pg.close()
  })

  it('accepts multi-file multipart uploads with zero note and stores files only in inbox', async () => {
    const ctx = buildTestContext(pg, tempStorageDir)
    const formData = new FormData()
    formData.append('mode', 'files')
    formData.append('files', new File([SAMPLE_PDF], 'usthb_2025.pdf', { type: 'application/pdf' }))
    formData.append('files', new File([SAMPLE_PNG], 'page2.png', { type: 'image/png' }))
    formData.append('files', new File([SAMPLE_ZIP], 'archive.zip', { type: 'application/zip' }))

    const res = await ctx.app.request('/api/submissions', {
      method: 'POST',
      body: formData
    })

    expect(res.status).toBe(201)
    const body = (await res.json()) as PublicSubmissionReceiptDto
    expect(body.contributorName).toBe('Anonymous')
    expect(body.note).toBeNull()
    expect(body.status).toBe('new')
    expect(body.fileCount).toBe(3)
    expect(body.files.map((file) => file.originalFilename)).toEqual([
      'usthb_2025.pdf',
      'page2.png',
      'archive.zip'
    ])

    const persisted = await ctx.submissionRepo.findById(body.id)
    expect(persisted?.files).toHaveLength(3)
    expect(await listBucketFiles(tempStorageDir, 'inbox')).toHaveLength(3)
    expect(await listBucketFiles(tempStorageDir, 'published')).toHaveLength(0)
  })

  it('accepts text and external link submissions with zero files via JSON and multipart', async () => {
    const ctx = buildTestContext(pg, tempStorageDir)

    const jsonRes = await ctx.app.request('/api/submissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'note',
        note: 'Google Drive link: https://drive.google.com/drive/folders/phd-exams-2025'
      })
    })
    expect(jsonRes.status).toBe(201)
    const jsonReceipt = (await jsonRes.json()) as PublicSubmissionReceiptDto
    expect(jsonReceipt.contributorName).toBe('Anonymous')
    expect(jsonReceipt.fileCount).toBe(0)
    expect(jsonReceipt.note).toContain('drive.google.com')

    const formData = new FormData()
    formData.append('mode', 'note')
    formData.append('contributorName', '@karim_constantine')
    formData.append('note', 'Request: Please add Constantine 2 2023 Distributed Systems exam')
    const multipartRes = await ctx.app.request('/api/submissions', {
      method: 'POST',
      body: formData
    })
    expect(multipartRes.status).toBe(201)
    const multipartReceipt = (await multipartRes.json()) as PublicSubmissionReceiptDto
    expect(multipartReceipt.contributorName).toBe('@karim_constantine')
    expect(multipartReceipt.fileCount).toBe(0)
    expect(await listBucketFiles(tempStorageDir, 'inbox')).toHaveLength(0)
  })

  it('accepts combined files, note, and contributor handle under a single submission entry', async () => {
    const ctx = buildTestContext(pg, tempStorageDir)
    const formData = new FormData()
    formData.append('mode', 'both')
    formData.append('contributorName', 'Nadia (USTHB)')
    formData.append('note', 'Scanned 2025 AI exam with solution draft')
    formData.append('files', new File([SAMPLE_PDF], 'ai_2025.pdf', { type: 'application/pdf' }))

    const res = await ctx.app.request('/api/submissions', {
      method: 'POST',
      body: formData
    })

    expect(res.status).toBe(201)
    const receipt = (await res.json()) as PublicSubmissionReceiptDto
    expect(receipt.contributorName).toBe('Nadia (USTHB)')
    expect(receipt.note).toBe('Scanned 2025 AI exam with solution draft')
    expect(receipt.fileCount).toBe(1)

    const persisted = await ctx.submissionRepo.findById(receipt.id)
    expect(persisted?.contributorName).toBe('Nadia (USTHB)')
    expect(persisted?.files).toHaveLength(1)
  })

  it('rejects empty, unsupported, spoofed, and oversized requests without writing inbox files', async () => {
    const ctx = buildTestContext(pg, tempStorageDir)

    const emptyRes = await ctx.app.request('/api/submissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'note', note: '   ' })
    })
    expect(emptyRes.status).toBe(400)

    const exeFile = new File([new Uint8Array([0x4d, 0x5a, 0x90, 0x00])], 'malware.exe', {
      type: 'application/octet-stream'
    })
    expect((await postSingleFile(ctx.app, exeFile)).status).toBe(400)

    const spoofedFile = new File([new TextEncoder().encode('not a pdf')], 'fake.pdf', {
      type: 'application/pdf'
    })
    expect((await postSingleFile(ctx.app, spoofedFile)).status).toBe(400)

    const hugeRes = await ctx.app.request('/api/submissions', {
      method: 'POST',
      headers: {
        'Content-Type': 'multipart/form-data; boundary=test',
        'Content-Length': String(60 * 1024 * 1024)
      },
      body: ''
    })
    expect(hugeRes.status).toBe(413)

    expect(await listBucketFiles(tempStorageDir, 'inbox')).toHaveLength(0)
  })

  it('enforces sliding-window IP rate limits and returns 429 with Retry-After', async () => {
    let nowMs = 1_000_000
    const ctx = buildTestContext(pg, tempStorageDir, {
      maxRequests: 2,
      windowMs: 60_000,
      now: () => nowMs
    })

    const sendFromIp = (ip: string, label: string) =>
      ctx.app.request('/api/submissions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': ip
        },
        body: JSON.stringify({ mode: 'note', note: `Submission ${label}` })
      })

    expect((await sendFromIp('203.0.113.10', '1')).status).toBe(201)
    expect((await sendFromIp('203.0.113.10', '2')).status).toBe(201)

    const throttled = await sendFromIp('203.0.113.10', '3')
    expect(throttled.status).toBe(429)
    expect(Number(throttled.headers.get('retry-after'))).toBeGreaterThanOrEqual(1)

    // Independent network IP is not blocked
    expect((await sendFromIp('203.0.113.99', 'other')).status).toBe(201)

    // After the window expires, the original IP can submit again
    nowMs += 61_000
    expect((await sendFromIp('203.0.113.10', '4')).status).toBe(201)
  })

  it('never exposes raw submissions via public GET routes or archive discovery/search (CON-2)', async () => {
    const ctx = buildTestContext(pg, tempStorageDir)
    const token = 'PRIVATE_INBOX_CON2_SENTINEL_9981'
    const formData = new FormData()
    formData.append('mode', 'both')
    formData.append('contributorName', 'SecretSender')
    formData.append('note', `Please review ${token}`)
    formData.append('files', new File([SAMPLE_PDF], `${token}.pdf`, { type: 'application/pdf' }))

    const postRes = await ctx.app.request('/api/submissions', {
      method: 'POST',
      body: formData
    })
    expect(postRes.status).toBe(201)
    const created = (await postRes.json()) as PublicSubmissionReceiptDto

    expect((await ctx.app.request('/api/submissions')).status).toBe(404)
    expect((await ctx.app.request(`/api/submissions/${created.id}`)).status).toBe(404)

    const publicEndpoints = ['/api/exams', '/api/courses', '/api/materials', '/api/discovery']
    for (const endpoint of publicEndpoints) {
      const res = await ctx.app.request(endpoint)
      expect(res.status).toBe(200)
      const bodyText = await res.text()
      expect(bodyText).not.toContain(token)
      expect(bodyText).not.toContain(created.id)
      expect(bodyText).not.toContain('SecretSender')
    }

    const searchRes = await ctx.app.request(`/api/search?q=${token}`)
    expect(searchRes.status).toBe(200)
    const searchBody = (await searchRes.json()) as {
      exams: unknown[]
      coursePacks: unknown[]
      materials: unknown[]
    }
    expect(searchBody.exams).toEqual([])
    expect(searchBody.coursePacks).toEqual([])
    expect(searchBody.materials).toEqual([])
  })
})
