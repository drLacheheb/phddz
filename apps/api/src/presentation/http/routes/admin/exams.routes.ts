import {
  examPaperFilterSchema,
  type ExamPaperMetadataInput,
  examPaperMetadataSchema
} from 'contracts'
import { Hono } from 'hono'

import {
  deleteExamPaperUseCase,
  getExamPaperFileUseCase,
  listExamPapersUseCase,
  publishExamPaperUseCase,
  updateExamPaperUseCase
} from '../../../../container'
import { DomainError, type PdfUploadPayload } from '../../../../domain'
import { respondWithDomainError } from '../../errors/map-domain-error'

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

export const adminExamsRoutes = new Hono()

adminExamsRoutes.get('/', async (c) => {
  const rawQuery = c.req.query()
  const parsedFilters = examPaperFilterSchema.safeParse({
    query: rawQuery.query ?? undefined,
    universityId: rawQuery.universityId ?? undefined,
    specialtyId: rawQuery.specialtyId ?? undefined,
    materialId: rawQuery.materialId ?? undefined,
    year: rawQuery.year ?? undefined,
    coeff: rawQuery.coeff ?? undefined
  })

  if (!parsedFilters.success) {
    return c.json({ error: 'Invalid filter parameters' }, 400)
  }

  try {
    const items = await listExamPapersUseCase.execute(parsedFilters.data)
    return c.json({ items })
  } catch (error: unknown) {
    return respondWithDomainError(c, error)
  }
})

adminExamsRoutes.post('/', async (c) => {
  try {
    const { metadata, file } = await parseExamMultipart(c.req.raw)
    if (!file) {
      throw new DomainError('VALIDATION', 'Attach a PDF file before publishing')
    }

    const created = await publishExamPaperUseCase.execute({
      ...metadata,
      file
    })
    return c.json(created, 201)
  } catch (error: unknown) {
    return respondWithDomainError(c, error)
  }
})

adminExamsRoutes.patch('/:id', async (c) => {
  try {
    const { metadata, file } = await parseExamMultipart(c.req.raw)
    const updated = await updateExamPaperUseCase.execute({
      id: c.req.param('id'),
      ...metadata,
      replacementFile: file
    })
    return c.json(updated)
  } catch (error: unknown) {
    return respondWithDomainError(c, error)
  }
})

adminExamsRoutes.delete('/:id', async (c) => {
  try {
    await deleteExamPaperUseCase.execute(c.req.param('id'))
    return c.json({ deleted: true })
  } catch (error: unknown) {
    return respondWithDomainError(c, error)
  }
})

adminExamsRoutes.get('/:id/file', async (c) => {
  try {
    const result = await getExamPaperFileUseCase.execute(c.req.param('id'))
    const disposition = c.req.query('download') === '1' ? 'attachment' : 'inline'

    return new Response(result.bytes.slice(), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${disposition}; filename="${result.downloadFilename}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store'
      }
    })
  } catch (error: unknown) {
    return respondWithDomainError(c, error)
  }
})
