import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { type PublicExamDetailResponseDto, type PublicExamListResponseDto } from 'contracts'
import { Hono } from 'hono'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  CreateCategoryItemUseCase,
  GetExamPaperFileUseCase,
  GetPublicExamPaperUseCase,
  ListPublicExamPapersUseCase,
  PublishExamPaperUseCase,
  RenameCategoryItemUseCase
} from '../../src/application/use-cases'
import { LocalFileStorageGateway } from '../../src/infrastructure/gateways'
import {
  DrizzleCategoryRepository,
  DrizzleExamPaperRepository
} from '../../src/infrastructure/repositories'
import { createPublicExamsRoutes } from '../../src/presentation/http/routes/public/exams.routes'
import { createTestPostgres, type TestPostgresInstance } from './createTestDatabase'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')

function buildPublicTestContext(pg: TestPostgresInstance, storageDir: string) {
  const storage = new LocalFileStorageGateway(storageDir)
  const categoryRepo = new DrizzleCategoryRepository(pg.db)
  const examRepo = new DrizzleExamPaperRepository(pg.db)

  const app = new Hono()
  app.route(
    '/api/exams',
    createPublicExamsRoutes({
      listPublicExamPapersUseCase: new ListPublicExamPapersUseCase(examRepo),
      getPublicExamPaperUseCase: new GetPublicExamPaperUseCase(examRepo),
      getExamPaperFileUseCase: new GetExamPaperFileUseCase(examRepo, storage)
    })
  )

  return {
    app,
    createCategory: new CreateCategoryItemUseCase(categoryRepo),
    renameCategory: new RenameCategoryItemUseCase(categoryRepo),
    publishExam: new PublishExamPaperUseCase(examRepo, categoryRepo, storage)
  }
}

describe('Public PhD exams HTTP routes (PGlite integration)', () => {
  let pg: TestPostgresInstance
  let tempStorageDir = ''

  beforeAll(async () => {
    pg = await createTestPostgres()
  })

  beforeEach(async () => {
    await pg.reset()
    tempStorageDir = await mkdtemp(path.join(os.tmpdir(), 'phddz-public-int-'))
  })

  afterEach(async () => {
    if (tempStorageDir) {
      await rm(tempStorageDir, { recursive: true, force: true })
    }
  })

  afterAll(async () => {
    await pg.close()
  })

  it('serves filtered archive listings, multi material queries, and companion details without auth', async () => {
    const ctx = buildPublicTestContext(pg, tempStorageDir)
    const usthb = await ctx.createCategory.execute({ kind: 'universities', name: 'USTHB' })
    const ai = await ctx.createCategory.execute({
      kind: 'specialties',
      name: 'Artificial Intelligence'
    })
    const ml = await ctx.createCategory.execute({ kind: 'materials', name: 'Machine Learning' })
    const nlp = await ctx.createCategory.execute({ kind: 'materials', name: 'NLP' })

    const coeff3 = await ctx.publishExam.execute({
      universityId: usthb.id,
      specialtyId: ai.id,
      year: 2025,
      coeff: 3,
      language: 'FR',
      materialIds: [ml.id, nlp.id],
      file: { fileName: 'raw-scan.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF }
    })
    const coeff1 = await ctx.publishExam.execute({
      universityId: usthb.id,
      specialtyId: ai.id,
      year: 2025,
      coeff: 1,
      language: 'EN',
      materialIds: [ml.id],
      file: { fileName: 'raw-common.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF }
    })

    const multiMatRes = await ctx.app.request(
      `/api/exams?materialId=${ml.id}&materialId=${nlp.id}&language=FR`
    )
    expect(multiMatRes.status).toBe(200)
    const multiMatBody = (await multiMatRes.json()) as PublicExamListResponseDto
    expect(multiMatBody.items.map((item) => item.id)).toEqual([coeff3.id])
    expect(multiMatBody.facets.totalPapers).toBe(2)
    expect(multiMatBody.pagination.totalItems).toBe(1)

    const pagedRes = await ctx.app.request('/api/exams?page=2&pageSize=1')
    expect(pagedRes.status).toBe(200)
    const pagedBody = (await pagedRes.json()) as PublicExamListResponseDto
    expect(pagedBody.items).toHaveLength(1)
    expect(pagedBody.pagination).toEqual({
      page: 2,
      pageSize: 1,
      totalItems: 2,
      totalPages: 2,
      hasPreviousPage: true,
      hasNextPage: false
    })

    const detailRes = await ctx.app.request(`/api/exams/${coeff3.id}`)
    expect(detailRes.status).toBe(200)
    const detailBody = (await detailRes.json()) as PublicExamDetailResponseDto
    expect(detailBody.companion?.id).toBe(coeff1.id)
  })

  it('streams inline preview and clean attachment download reflecting category renames', async () => {
    const ctx = buildPublicTestContext(pg, tempStorageDir)
    const usthb = await ctx.createCategory.execute({ kind: 'universities', name: 'USTHB' })
    const ai = await ctx.createCategory.execute({ kind: 'specialties', name: 'AI' })
    const ml = await ctx.createCategory.execute({ kind: 'materials', name: 'ML' })

    const exam = await ctx.publishExam.execute({
      universityId: usthb.id,
      specialtyId: ai.id,
      year: 2025,
      coeff: 3,
      language: 'FR',
      materialIds: [ml.id],
      file: { fileName: 'scan_01.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF }
    })

    await ctx.renameCategory.execute({ kind: 'universities', id: usthb.id, name: 'USTHB Algiers' })

    const inlineRes = await ctx.app.request(`/api/exams/${exam.id}/file`)
    expect(inlineRes.status).toBe(200)
    expect(inlineRes.headers.get('content-type')).toBe('application/pdf')
    expect(inlineRes.headers.get('content-disposition')).toBe(
      'inline; filename="USTHB-Algiers_2025_AI_Coeff3_FR.pdf"; filename*=UTF-8\'\'USTHB-Algiers_2025_AI_Coeff3_FR.pdf'
    )
    expect(inlineRes.headers.get('accept-ranges')).toBe('bytes')
    expect(inlineRes.headers.get('cache-control')).toContain('public, max-age=3600')
    expect(inlineRes.headers.get('last-modified')).toBeTruthy()
    const etag = inlineRes.headers.get('etag')
    expect(etag).toMatch(/^"[0-9a-f]{32}"$/)

    const notModifiedRes = await ctx.app.request(`/api/exams/${exam.id}/file`, {
      headers: { 'If-None-Match': etag ?? '' }
    })
    expect(notModifiedRes.status).toBe(304)
    expect((await notModifiedRes.arrayBuffer()).byteLength).toBe(0)

    const partialRes = await ctx.app.request(`/api/exams/${exam.id}/file`, {
      headers: { Range: 'bytes=0-7' }
    })
    expect(partialRes.status).toBe(206)
    expect(partialRes.headers.get('content-range')).toBe(
      `bytes 0-7/${String(SAMPLE_PDF.byteLength)}`
    )
    expect(partialRes.headers.get('content-length')).toBe('8')
    expect(await partialRes.text()).toBe('%PDF-1.7')

    const badRangeRes = await ctx.app.request(`/api/exams/${exam.id}/file`, {
      headers: { Range: 'bytes=9999-10000' }
    })
    expect(badRangeRes.status).toBe(416)
    expect(badRangeRes.headers.get('content-range')).toBe(
      `bytes */${String(SAMPLE_PDF.byteLength)}`
    )

    const headRes = await ctx.app.request(`/api/exams/${exam.id}/file`, { method: 'HEAD' })
    expect(headRes.status).toBe(200)
    expect(headRes.headers.get('content-length')).toBe(String(SAMPLE_PDF.byteLength))
    expect((await headRes.arrayBuffer()).byteLength).toBe(0)

    const downloadRes = await ctx.app.request(`/api/exams/${exam.id}/file?download=1`)
    expect(downloadRes.status).toBe(200)
    expect(downloadRes.headers.get('content-disposition')).toBe(
      'attachment; filename="USTHB-Algiers_2025_AI_Coeff3_FR.pdf"; filename*=UTF-8\'\'USTHB-Algiers_2025_AI_Coeff3_FR.pdf'
    )
  })

  it('returns 400 on invalid filters and 404 on unknown exam IDs', async () => {
    const ctx = buildPublicTestContext(pg, tempStorageDir)

    const badFilter = await ctx.app.request('/api/exams?year=2015')
    expect(badFilter.status).toBe(400)

    const badPage = await ctx.app.request('/api/exams?page=0')
    expect(badPage.status).toBe(400)

    const missingExam = await ctx.app.request('/api/exams/does-not-exist')
    expect(missingExam.status).toBe(404)
  })
})
