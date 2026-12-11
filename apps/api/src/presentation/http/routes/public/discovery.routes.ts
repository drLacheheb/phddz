import { Hono } from 'hono'

import type { GetPublicDiscoveryUseCase } from '../../../../application/use-cases'
import { respondWithDomainError } from '../../errors/map-domain-error'

export interface PublicDiscoveryRouteDeps {
  getPublicDiscoveryUseCase: GetPublicDiscoveryUseCase
}

export function createPublicDiscoveryRoutes(deps: PublicDiscoveryRouteDeps): Hono {
  const routes = new Hono()

  routes.get('/', async (c) => {
    try {
      return c.json(await deps.getPublicDiscoveryUseCase.execute())
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  return routes
}
