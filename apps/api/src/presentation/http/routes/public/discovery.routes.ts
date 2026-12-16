import { Hono } from 'hono'

import type { GetPublicDiscoveryUseCase } from '../../../../application/use-cases'
import { respondWithDomainError } from '../../errors/map-domain-error'
import { PUBLIC_CATALOG_CACHE_CONTROL } from '../../responses/cacheHeaders'

export interface PublicDiscoveryRouteDeps {
  getPublicDiscoveryUseCase: GetPublicDiscoveryUseCase
}

export function createPublicDiscoveryRoutes(deps: PublicDiscoveryRouteDeps): Hono {
  const routes = new Hono()

  routes.get('/', async (c) => {
    try {
      const payload = await deps.getPublicDiscoveryUseCase.execute()
      c.header('Cache-Control', PUBLIC_CATALOG_CACHE_CONTROL)
      return c.json(payload)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  return routes
}
