import { adminSubmissionsListQuerySchema, updateAdminSubmissionBodySchema } from 'contracts'
import { Hono } from 'hono'

import type {
  DeleteSubmissionUseCase,
  DownloadSubmissionArchiveUseCase,
  GetAdminSubmissionUseCase,
  GetSubmissionFileUseCase,
  ListAdminSubmissionsUseCase,
  PurgeSubmissionFilesUseCase,
  UpdateAdminSubmissionUseCase
} from '../../../../application/use-cases'
import { respondWithDomainError } from '../../errors/map-domain-error'

export interface AdminSubmissionsRouteDeps {
  listAdminSubmissionsUseCase: ListAdminSubmissionsUseCase
  getAdminSubmissionUseCase: GetAdminSubmissionUseCase
  updateAdminSubmissionUseCase: UpdateAdminSubmissionUseCase
  getSubmissionFileUseCase: GetSubmissionFileUseCase
  downloadSubmissionArchiveUseCase: DownloadSubmissionArchiveUseCase
  purgeSubmissionFilesUseCase: PurgeSubmissionFilesUseCase
  deleteSubmissionUseCase: DeleteSubmissionUseCase
}

async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    return null
  }
}

function registerSubmissionReadRoutes(routes: Hono, deps: AdminSubmissionsRouteDeps): void {
  routes.get('/', async (c) => {
    const rawQuery = c.req.query()
    const parsedQuery = adminSubmissionsListQuerySchema.safeParse({
      status: rawQuery.status && rawQuery.status.length > 0 ? rawQuery.status : undefined,
      query: rawQuery.query && rawQuery.query.length > 0 ? rawQuery.query : undefined
    })

    if (!parsedQuery.success) {
      return c.json({ error: 'Invalid filter parameters' }, 400)
    }

    try {
      const result = await deps.listAdminSubmissionsUseCase.execute(parsedQuery.data)
      return c.json(result)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  routes.get('/:id', async (c) => {
    try {
      const submission = await deps.getAdminSubmissionUseCase.execute(c.req.param('id'))
      return c.json(submission)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })
}

function registerSubmissionDownloadRoutes(routes: Hono, deps: AdminSubmissionsRouteDeps): void {
  routes.get('/:id/files/archive', async (c) => {
    try {
      const result = await deps.downloadSubmissionArchiveUseCase.execute(c.req.param('id'))
      return new Response(result.bytes.slice(), {
        status: 200,
        headers: {
          'Content-Type': 'application/zip',
          'Content-Disposition': `attachment; filename="${result.downloadFilename}"`,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'private, no-store'
        }
      })
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  routes.get('/:id/files/:fileId', async (c) => {
    try {
      const result = await deps.getSubmissionFileUseCase.execute({
        submissionId: c.req.param('id'),
        fileId: c.req.param('fileId')
      })
      return new Response(result.bytes.slice(), {
        status: 200,
        headers: {
          'Content-Type': result.mimeType,
          'Content-Disposition': `attachment; filename="${result.downloadFilename}"`,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'private, no-store'
        }
      })
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })
}

function registerSubmissionWriteRoutes(routes: Hono, deps: AdminSubmissionsRouteDeps): void {
  routes.patch('/:id', async (c) => {
    const parsedBody = updateAdminSubmissionBodySchema.safeParse(await readJsonBody(c.req.raw))
    if (!parsedBody.success) {
      const message = parsedBody.error.issues[0]?.message ?? 'Invalid submission update payload'
      return c.json({ error: message }, 400)
    }

    try {
      const updated = await deps.updateAdminSubmissionUseCase.execute({
        id: c.req.param('id'),
        status: parsedBody.data.status,
        adminNote: parsedBody.data.adminNote
      })
      return c.json(updated)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  routes.delete('/:id/files', async (c) => {
    try {
      const result = await deps.purgeSubmissionFilesUseCase.execute(c.req.param('id'))
      return c.json(result)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  routes.delete('/:id', async (c) => {
    try {
      await deps.deleteSubmissionUseCase.execute(c.req.param('id'))
      return c.json({ deleted: true })
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })
}

export function createAdminSubmissionsRoutes(deps: AdminSubmissionsRouteDeps): Hono {
  const routes = new Hono()
  registerSubmissionReadRoutes(routes, deps)
  registerSubmissionDownloadRoutes(routes, deps)
  registerSubmissionWriteRoutes(routes, deps)
  return routes
}
