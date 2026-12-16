import {
  coursePackFilterSchema,
  type CoursePackMetadataInput,
  coursePackMetadataSchema,
  type CourseSheetCategory,
  courseSheetCategorySchema,
  courseSheetUpdateSchema,
  reorderCourseSheetsSchema
} from 'contracts'
import { Hono } from 'hono'

import type {
  AddCourseSheetsUseCase,
  CourseSheetUploadItem,
  CreateCoursePackUseCase,
  DeleteCoursePackUseCase,
  DeleteCourseSheetUseCase,
  GetCoursePackUseCase,
  GetCourseSheetFileUseCase,
  ListCoursePacksUseCase,
  ReorderCourseSheetsUseCase,
  UpdateCoursePackUseCase,
  UpdateCourseSheetUseCase
} from '../../../../application/use-cases'
import { DomainError, type PdfUploadPayload } from '../../../../domain'
import { respondWithDomainError } from '../../errors/map-domain-error'
import {
  buildPdfFileResponse,
  PRIVATE_PDF_CACHE_CONTROL
} from '../../responses/buildPdfFileResponse'

export interface AdminCoursesRouteDeps {
  listCoursePacksUseCase: ListCoursePacksUseCase
  getCoursePackUseCase: GetCoursePackUseCase
  createCoursePackUseCase: CreateCoursePackUseCase
  updateCoursePackUseCase: UpdateCoursePackUseCase
  deleteCoursePackUseCase: DeleteCoursePackUseCase
  addCourseSheetsUseCase: AddCourseSheetsUseCase
  updateCourseSheetUseCase: UpdateCourseSheetUseCase
  reorderCourseSheetsUseCase: ReorderCourseSheetsUseCase
  deleteCourseSheetUseCase: DeleteCourseSheetUseCase
  getCourseSheetFileUseCase: GetCourseSheetFileUseCase
}

async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    throw new DomainError('VALIDATION', 'Invalid JSON request body')
  }
}

async function parsePackMetadata(request: Request): Promise<CoursePackMetadataInput> {
  const body = await parseJsonBody(request)
  const parsed = coursePackMetadataSchema.safeParse(body)
  if (!parsed.success) {
    throw new DomainError(
      'VALIDATION',
      parsed.error.issues[0]?.message ?? 'Invalid course pack metadata'
    )
  }
  return parsed.data
}

async function fileToPdfPayload(entry: File): Promise<PdfUploadPayload> {
  return {
    fileName: entry.name,
    mimeType: entry.type,
    bytes: new Uint8Array(await entry.arrayBuffer())
  }
}

async function parseSheetUploads(
  request: Request
): Promise<{ category: CourseSheetCategory; items: CourseSheetUploadItem[] }> {
  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    throw new DomainError('VALIDATION', 'Expected multipart form submission')
  }

  const parsedCategory = courseSheetCategorySchema.safeParse(formData.get('category'))
  if (!parsedCategory.success) {
    throw new DomainError('VALIDATION', 'Select a valid sheet category (cours, td, or tp)')
  }

  const rawFiles = [...formData.getAll('files'), ...formData.getAll('file')].filter(
    (entry): entry is File => entry instanceof File && entry.size > 0
  )
  const rawTitle = formData.get('title')
  const explicitTitle =
    typeof rawTitle === 'string' && rawTitle.trim().length > 0 ? rawTitle.trim() : undefined

  const items: CourseSheetUploadItem[] = []
  for (const file of rawFiles) {
    items.push({
      title: rawFiles.length === 1 ? explicitTitle : undefined,
      file: await fileToPdfPayload(file)
    })
  }

  return { category: parsedCategory.data, items }
}

async function parseSheetUpdate(request: Request): Promise<{
  title?: string | undefined
  replacementFile?: PdfUploadPayload | undefined
}> {
  const contentType = request.headers.get('content-type') ?? ''
  if (contentType.includes('multipart/form-data')) {
    const formData = await request.formData()
    const rawTitle = formData.get('title')
    const title = typeof rawTitle === 'string' ? rawTitle : undefined
    const fileEntry = formData.get('file')
    const replacementFile =
      fileEntry instanceof File && fileEntry.size > 0
        ? await fileToPdfPayload(fileEntry)
        : undefined
    return { title, replacementFile }
  }

  const body = await parseJsonBody(request)
  const parsed = courseSheetUpdateSchema.safeParse(body)
  if (!parsed.success) {
    throw new DomainError('VALIDATION', parsed.error.issues[0]?.message ?? 'Invalid sheet update')
  }
  return { title: parsed.data.title }
}

function parseCoursePackFilters(raw: Record<string, string | undefined>) {
  return coursePackFilterSchema.safeParse({
    query: raw.query,
    universityId: raw.universityId,
    materialId: raw.materialId,
    semester: raw.semester,
    academicYear: raw.academicYear,
    language: raw.language,
    track: raw.track,
    hasCategory: raw.hasCategory,
    page: raw.page,
    pageSize: raw.pageSize
  })
}

function registerCoursePackReadRoutes(routes: Hono, deps: AdminCoursesRouteDeps): void {
  routes.get('/', async (c) => {
    const parsed = parseCoursePackFilters(c.req.query())
    if (!parsed.success) {
      return c.json({ error: 'Invalid filter parameters' }, 400)
    }
    try {
      const result = await deps.listCoursePacksUseCase.execute(parsed.data)
      return c.json(result)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  routes.get('/:id', async (c) => {
    try {
      return c.json(await deps.getCoursePackUseCase.execute(c.req.param('id')))
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })
}

function registerCoursePackWriteRoutes(routes: Hono, deps: AdminCoursesRouteDeps): void {
  routes.post('/', async (c) => {
    try {
      const metadata = await parsePackMetadata(c.req.raw)
      return c.json(await deps.createCoursePackUseCase.execute(metadata), 201)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  routes.patch('/:id', async (c) => {
    try {
      const metadata = await parsePackMetadata(c.req.raw)
      return c.json(
        await deps.updateCoursePackUseCase.execute({ id: c.req.param('id'), ...metadata })
      )
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  routes.delete('/:id', async (c) => {
    try {
      await deps.deleteCoursePackUseCase.execute(c.req.param('id'))
      return c.json({ deleted: true })
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })
}

function registerCourseSheetUploadAndReorderRoutes(
  routes: Hono,
  deps: AdminCoursesRouteDeps
): void {
  routes.post('/:id/sheets', async (c) => {
    try {
      const { category, items } = await parseSheetUploads(c.req.raw)
      const created = await deps.addCourseSheetsUseCase.execute({
        coursePackId: c.req.param('id'),
        category,
        items
      })
      return c.json({ items: created }, 201)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  routes.patch('/:id/sheets/reorder', async (c) => {
    try {
      const body = await parseJsonBody(c.req.raw)
      const parsed = reorderCourseSheetsSchema.safeParse(body)
      if (!parsed.success) {
        throw new DomainError(
          'VALIDATION',
          parsed.error.issues[0]?.message ?? 'Invalid sheet order'
        )
      }
      const items = await deps.reorderCourseSheetsUseCase.execute({
        coursePackId: c.req.param('id'),
        category: parsed.data.category,
        sheetIds: parsed.data.sheetIds
      })
      return c.json({ items })
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })
}

function registerCourseSheetItemRoutes(routes: Hono, deps: AdminCoursesRouteDeps): void {
  routes.patch('/:id/sheets/:sheetId', async (c) => {
    try {
      const payload = await parseSheetUpdate(c.req.raw)
      const updated = await deps.updateCourseSheetUseCase.execute({
        coursePackId: c.req.param('id'),
        sheetId: c.req.param('sheetId'),
        ...payload
      })
      return c.json(updated)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  routes.delete('/:id/sheets/:sheetId', async (c) => {
    try {
      await deps.deleteCourseSheetUseCase.execute({
        coursePackId: c.req.param('id'),
        sheetId: c.req.param('sheetId')
      })
      return c.json({ deleted: true })
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })
}

function registerCourseSheetFileRoute(routes: Hono, deps: AdminCoursesRouteDeps): void {
  routes.on(['GET', 'HEAD'], '/:id/sheets/:sheetId/file', async (c) => {
    try {
      const result = await deps.getCourseSheetFileUseCase.execute({
        coursePackId: c.req.param('id'),
        sheetId: c.req.param('sheetId')
      })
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

export function createAdminCoursesRoutes(deps: AdminCoursesRouteDeps): Hono {
  const routes = new Hono()
  registerCoursePackReadRoutes(routes, deps)
  registerCoursePackWriteRoutes(routes, deps)
  registerCourseSheetUploadAndReorderRoutes(routes, deps)
  registerCourseSheetItemRoutes(routes, deps)
  registerCourseSheetFileRoute(routes, deps)
  return routes
}
