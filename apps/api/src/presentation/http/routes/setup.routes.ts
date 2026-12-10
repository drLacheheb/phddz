import { setupAdminSchema } from 'contracts'
import { Hono } from 'hono'

import { completeInitialSetupUseCase, getSetupStatusUseCase } from '../../../container'
import { respondWithDomainError } from '../errors/map-domain-error'

async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    return null
  }
}

export const setupRoutes = new Hono()

setupRoutes.get('/status', async (c) => {
  try {
    const status = await getSetupStatusUseCase.execute()
    c.header('Cache-Control', 'no-store')
    return c.json(status)
  } catch (error: unknown) {
    return respondWithDomainError(c, error)
  }
})

setupRoutes.post('/admin', async (c) => {
  const parsedBody = setupAdminSchema.safeParse(await readJsonBody(c.req.raw))
  if (!parsedBody.success) {
    const message = parsedBody.error.issues[0]?.message ?? 'Invalid setup payload'
    return c.json({ error: message }, 400)
  }

  try {
    const created = await completeInitialSetupUseCase.execute(parsedBody.data)
    return c.json(created, 201)
  } catch (error: unknown) {
    return respondWithDomainError(c, error)
  }
})
