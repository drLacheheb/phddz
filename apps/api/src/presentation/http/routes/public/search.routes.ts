import { publicSearchFilterSchema } from 'contracts'
import { Hono } from 'hono'

import type { SearchPublicArchiveUseCase } from '../../../../application/use-cases'
import { respondWithDomainError } from '../../errors/map-domain-error'

export interface PublicSearchRouteDeps {
  searchPublicArchiveUseCase: SearchPublicArchiveUseCase
}

export function createPublicSearchRoutes(deps: PublicSearchRouteDeps): Hono {
  const routes = new Hono()

  routes.get('/', async (c) => {
    const rawQuery = c.req.query('q') ?? c.req.query('query') ?? ''
    const parsed = publicSearchFilterSchema.safeParse({ query: rawQuery })
    if (!parsed.success) {
      return c.json({ error: 'Invalid search query' }, 400)
    }

    try {
      return c.json(await deps.searchPublicArchiveUseCase.execute(parsed.data.query))
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  return routes
}
