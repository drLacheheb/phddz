import { examPaperFilterSchema } from 'contracts'
import { type Context, Hono } from 'hono'

import type {
  GetExamPaperFileUseCase,
  GetPublicExamPaperUseCase,
  ListPublicExamPapersUseCase
} from '../../../../application/use-cases'
import { respondWithDomainError } from '../../errors/map-domain-error'
import {
  buildPdfFileResponse,
  PUBLIC_PDF_CACHE_CONTROL
} from '../../responses/buildPdfFileResponse'
import { PUBLIC_CATALOG_CACHE_CONTROL } from '../../responses/cacheHeaders'

export interface PublicExamsRouteDeps {
  listPublicExamPapersUseCase: ListPublicExamPapersUseCase
  getPublicExamPaperUseCase: GetPublicExamPaperUseCase
  getExamPaperFileUseCase: GetExamPaperFileUseCase
}

function parseMaterialIdQueries(c: Context): string[] | undefined {
  const repeatedIds = [
    ...(c.req.queries('materialId') ?? []),
    ...(c.req.queries('materialIds') ?? [])
  ]
  const normalized = repeatedIds
    .flatMap((entry) => entry.split(','))
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)

  if (normalized.length === 0) {
    return undefined
  }
  return Array.from(new Set(normalized))
}

function parseOptionalParam(value: string | undefined): string | undefined {
  if (!value) {
    return undefined
  }
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

function registerPublicListRoute(routes: Hono, deps: PublicExamsRouteDeps): void {
  routes.get('/', async (c) => {
    const rawQuery = c.req.query()
    const parsedFilters = examPaperFilterSchema.safeParse({
      query: parseOptionalParam(rawQuery.query),
      universityId: parseOptionalParam(rawQuery.universityId),
      specialtyId: parseOptionalParam(rawQuery.specialtyId),
      materialIds: parseMaterialIdQueries(c),
      year: parseOptionalParam(rawQuery.year),
      coeff: parseOptionalParam(rawQuery.coeff),
      language: parseOptionalParam(rawQuery.language),
      page: parseOptionalParam(rawQuery.page),
      pageSize: parseOptionalParam(rawQuery.pageSize)
    })

    if (!parsedFilters.success) {
      return c.json({ error: 'Invalid filter parameters' }, 400)
    }

    try {
      const result = await deps.listPublicExamPapersUseCase.execute(parsedFilters.data)
      c.header('Cache-Control', PUBLIC_CATALOG_CACHE_CONTROL)
      return c.json(result)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })
}

function registerPublicDetailRoutes(routes: Hono, deps: PublicExamsRouteDeps): void {
  routes.get('/:id', async (c) => {
    try {
      const result = await deps.getPublicExamPaperUseCase.execute(c.req.param('id'))
      c.header('Cache-Control', PUBLIC_CATALOG_CACHE_CONTROL)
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
        canonicalPath: result.canonicalPath,
        disposition,
        cacheControl: PUBLIC_PDF_CACHE_CONTROL
      })
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })
}

export function createPublicExamsRoutes(deps: PublicExamsRouteDeps): Hono {
  const routes = new Hono()
  registerPublicListRoute(routes, deps)
  registerPublicDetailRoutes(routes, deps)
  return routes
}
