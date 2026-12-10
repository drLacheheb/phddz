import { setupAdminSchema } from 'contracts'
import { Hono } from 'hono'

import type {
  CompleteInitialSetupUseCase,
  GetSetupStatusUseCase
} from '../../../application/use-cases'
import { respondWithDomainError } from '../errors/map-domain-error'

export interface SetupRouteDeps {
  getSetupStatusUseCase: GetSetupStatusUseCase
  completeInitialSetupUseCase: CompleteInitialSetupUseCase
}

async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    return null
  }
}

export function createSetupRoutes(deps: SetupRouteDeps): Hono {
  const routes = new Hono()

  routes.get('/status', async (c) => {
    try {
      const status = await deps.getSetupStatusUseCase.execute()
      c.header('Cache-Control', 'no-store')
      return c.json(status)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  routes.post('/admin', async (c) => {
    const parsedBody = setupAdminSchema.safeParse(await readJsonBody(c.req.raw))
    if (!parsedBody.success) {
      const message = parsedBody.error.issues[0]?.message ?? 'Invalid setup payload'
      return c.json({ error: message }, 400)
    }

    try {
      const created = await deps.completeInitialSetupUseCase.execute(parsedBody.data)
      return c.json(created, 201)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  return routes
}
