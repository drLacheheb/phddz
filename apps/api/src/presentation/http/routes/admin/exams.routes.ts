import {
  examPaperFilterSchema,
  type ExamPaperMetadataInput,
  examPaperMetadataSchema
} from 'contracts'
import { Hono } from 'hono'

import type {
  DeleteExamPaperUseCase,
  GetExamPaperFileUseCase,
  ListExamPapersUseCase,
  PublishExamPaperUseCase,
  UpdateExamPaperUseCase
} from '../../../../application/use-cases'
import { DomainError, type PdfUploadPayload } from '../../../../domain'
import { respondWithDomainError } from '../../errors/map-domain-error'
import {
  buildPdfFileResponse,
  PRIVATE_PDF_CACHE_CONTROL
} from '../../responses/buildPdfFileResponse'

export interface AdminExamsRouteDeps {
  listExamPapersUseCase: ListExamPapersUseCase
  publishExamPaperUseCase: PublishExamPaperUseCase
  updateExamPaperUseCase: UpdateExamPaperUseCase
  deleteExamPaperUseCase: DeleteExamPaperUseCase
  getExamPaperFileUseCase: GetExamPaperFileUseCase
}

function parseMaterialIds(formData: FormData): string[] {
  const rawEntries = formData.getAll('materialIds')
  if (rawEntries.length === 1 && typeof rawEntries[0] === 'string') {
    const single = rawEntries[0].trim()
    if (single.startsWith('[')) {
      const parsed: unknown = JSON.parse(single)
      return Array.isArray(parsed)
        ? parsed.filter((value): value is string => typeof value === 'string')
        : []
    }
  }
  return rawEntries.filter((value): value is string => typeof value === 'string')
}

async function parseOptionalPdf(formData: FormData): Promise<PdfUploadPayload | undefined> {
  const entry = formData.get('file')
  if (!(entry instanceof File) || entry.size === 0) {
    return undefined
  }
  return {
    fileName: entry.name,
    mimeType: entry.type,
    bytes: new Uint8Array(await entry.arrayBuffer())
  }
}

async function parseExamMultipart(request: Request): Promise<{
  metadata: ExamPaperMetadataInput
  file: PdfUploadPayload | undefined
}> {
  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    throw new DomainError('VALIDATION', 'Expected multipart form submission')
  }

  let materialIds: string[]
  try {
    materialIds = parseMaterialIds(formData)
  } catch {
    throw new DomainError('VALIDATION', 'Invalid materialIds payload')
  }

  const parsed = examPaperMetadataSchema.safeParse({
    universityId: formData.get('universityId'),
    specialtyId: formData.get('specialtyId'),
    year: formData.get('year'),
    coeff: formData.get('coeff'),
    language: formData.get('language'),
    materialIds
  })

  if (!parsed.success) {
    throw new DomainError('VALIDATION', parsed.error.issues[0]?.message ?? 'Invalid exam metadata')
  }

  const file = await parseOptionalPdf(formData)
  return { metadata: parsed.data, file }
}

function parseAdminExamFilters(rawQuery: Record<string, string | undefined>) {
  return examPaperFilterSchema.safeParse({
    query: rawQuery.query,
    universityId: rawQuery.universityId,
    specialtyId: rawQuery.specialtyId,
    materialId: rawQuery.materialId,
    year: rawQuery.year,
    coeff: rawQuery.coeff,
    page: rawQuery.page,
    pageSize: rawQuery.pageSize
  })
}

function registerExamReadRoutes(routes: Hono, deps: AdminExamsRouteDeps): void {
  routes.get('/', async (c) => {
    const parsedFilters = parseAdminExamFilters(c.req.query())
    if (!parsedFilters.success) {
      return c.json({ error: 'Invalid filter parameters' }, 400)
    }

    try {
      const result = await deps.listExamPapersUseCase.execute(parsedFilters.data)
      return c.json(result)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  routes.on(['GET', 'HEAD'], '/:id/file', async (c) => {
    try {
      const result = await deps.getExamPaperFileUseCase.execute(c.req.param('id'))
      const disposition = c.req.query('download') === '1' ? 'attachment' : 'inline'

      return await buildPdfFileResponse(c.req.raw, {
        sizeBytes: result.sizeBytes,
        etag: result.etag,
        openStream: result.openStream,
        downloadFilename: result.downloadFilename,
        updatedAt: result.updatedAt,
        disposition,
        cacheControl: PRIVATE_PDF_CACHE_CONTROL,
        noIndex: true
      })
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })
}

function registerExamWriteRoutes(routes: Hono, deps: AdminExamsRouteDeps): void {
  routes.post('/', async (c) => {
    try {
      const { metadata, file } = await parseExamMultipart(c.req.raw)
      if (!file) {
        throw new DomainError('VALIDATION', 'Attach a PDF file before publishing')
      }

      const created = await deps.publishExamPaperUseCase.execute({ ...metadata, file })
      return c.json(created, 201)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  routes.patch('/:id', async (c) => {
    try {
      const { metadata, file } = await parseExamMultipart(c.req.raw)
      const updated = await deps.updateExamPaperUseCase.execute({
        id: c.req.param('id'),
        ...metadata,
        replacementFile: file
      })
      return c.json(updated)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  routes.delete('/:id', async (c) => {
    try {
      await deps.deleteExamPaperUseCase.execute(c.req.param('id'))
      return c.json({ deleted: true })
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })
}

export function createAdminExamsRoutes(deps: AdminExamsRouteDeps): Hono {
  const routes = new Hono()
  registerExamReadRoutes(routes, deps)
  registerExamWriteRoutes(routes, deps)
  return routes
}
