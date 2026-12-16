import { coursePackFilterSchema } from 'contracts'
import { type Context, Hono } from 'hono'

import type {
  GetCourseSheetFileUseCase,
  GetPublicCoursePackUseCase,
  ListPublicCoursePacksUseCase
} from '../../../../application/use-cases'
import { respondWithDomainError } from '../../errors/map-domain-error'
import {
  buildPdfFileResponse,
  PUBLIC_PDF_CACHE_CONTROL
} from '../../responses/buildPdfFileResponse'
import { PUBLIC_CATALOG_CACHE_CONTROL } from '../../responses/cacheHeaders'

export interface PublicCoursesRouteDeps {
  listPublicCoursePacksUseCase: ListPublicCoursePacksUseCase
  getPublicCoursePackUseCase: GetPublicCoursePackUseCase
  getCourseSheetFileUseCase: GetCourseSheetFileUseCase
}

function parseOptionalParam(value: string | undefined): string | undefined {
  if (!value) {
    return undefined
  }
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

function parseRequiredCategories(c: Context): string[] | undefined {
  const repeated = [...(c.req.queries('has') ?? []), ...(c.req.queries('hasCategory') ?? [])]
  const collected = repeated
    .flatMap((entry) => entry.split(','))
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0)

  const raw = c.req.query()
  if (raw.hasCours === 'true' || raw.hasCours === '1') {
    collected.push('cours')
  }
  if (raw.hasTd === 'true' || raw.hasTd === '1') {
    collected.push('td')
  }
  if (raw.hasTp === 'true' || raw.hasTp === '1') {
    collected.push('tp')
  }

  return collected.length > 0 ? Array.from(new Set(collected)) : undefined
}

function parsePublicCourseFilters(c: Context) {
  const raw = c.req.query()
  return coursePackFilterSchema.safeParse({
    query: parseOptionalParam(raw.query),
    universityId: parseOptionalParam(raw.universityId),
    materialId: parseOptionalParam(raw.materialId),
    semester: parseOptionalParam(raw.semester),
    academicYear: parseOptionalParam(raw.academicYear),
    language: parseOptionalParam(raw.language),
    track: parseOptionalParam(raw.track),
    requiredCategories: parseRequiredCategories(c),
    page: parseOptionalParam(raw.page),
    pageSize: parseOptionalParam(raw.pageSize)
  })
}

function registerPublicCourseListRoute(routes: Hono, deps: PublicCoursesRouteDeps): void {
  routes.get('/', async (c) => {
    const parsed = parsePublicCourseFilters(c)
    if (!parsed.success) {
      return c.json({ error: 'Invalid filter parameters' }, 400)
    }

    try {
      const result = await deps.listPublicCoursePacksUseCase.execute(parsed.data)
      c.header('Cache-Control', PUBLIC_CATALOG_CACHE_CONTROL)
      return c.json(result)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })
}

function registerPublicCourseDetailRoutes(routes: Hono, deps: PublicCoursesRouteDeps): void {
  routes.get('/:id', async (c) => {
    try {
      const result = await deps.getPublicCoursePackUseCase.execute(c.req.param('id'))
      c.header('Cache-Control', PUBLIC_CATALOG_CACHE_CONTROL)
      return c.json(result)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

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
        canonicalPath: result.canonicalPath,
        disposition,
        cacheControl: PUBLIC_PDF_CACHE_CONTROL
      })
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })
}

export function createPublicCoursesRoutes(deps: PublicCoursesRouteDeps): Hono {
  const routes = new Hono()
  registerPublicCourseListRoute(routes, deps)
  registerPublicCourseDetailRoutes(routes, deps)
  return routes
}
