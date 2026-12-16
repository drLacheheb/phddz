import { publicMaterialListFilterSchema } from 'contracts'
import { Hono } from 'hono'

import type {
  GetPublicMaterialHubUseCase,
  ListPublicMaterialsUseCase
} from '../../../../application/use-cases'
import { respondWithDomainError } from '../../errors/map-domain-error'
import { PUBLIC_CATALOG_CACHE_CONTROL } from '../../responses/cacheHeaders'

export interface PublicMaterialsRouteDeps {
  listPublicMaterialsUseCase: ListPublicMaterialsUseCase
  getPublicMaterialHubUseCase: GetPublicMaterialHubUseCase
}

function parseOptionalParam(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed && trimmed.length > 0 ? trimmed : undefined
}

export function createPublicMaterialsRoutes(deps: PublicMaterialsRouteDeps): Hono {
  const routes = new Hono()

  routes.get('/', async (c) => {
    const raw = c.req.query()
    const parsed = publicMaterialListFilterSchema.safeParse({
      query: parseOptionalParam(raw.query),
      only: parseOptionalParam(raw.only)
    })
    if (!parsed.success) {
      return c.json({ error: 'Invalid filter parameters' }, 400)
    }

    try {
      const result = await deps.listPublicMaterialsUseCase.execute(parsed.data)
      c.header('Cache-Control', PUBLIC_CATALOG_CACHE_CONTROL)
      return c.json(result)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  routes.get('/:slug', async (c) => {
    try {
      const result = await deps.getPublicMaterialHubUseCase.execute(c.req.param('slug'))
      c.header('Cache-Control', PUBLIC_CATALOG_CACHE_CONTROL)
      return c.json(result)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  return routes
}
