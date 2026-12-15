import {
  type CategoryKind,
  categoryKindSchema,
  createCategoryItemSchema,
  updateCategoryItemSchema
} from 'contracts'
import { Hono } from 'hono'

import type {
  CreateCategoryItemUseCase,
  DeleteCategoryItemUseCase,
  ListCategoriesUseCase,
  RenameCategoryItemUseCase
} from '../../../../application/use-cases'
import { respondWithDomainError } from '../../errors/map-domain-error'

export interface AdminCategoriesRouteDeps {
  listCategoriesUseCase: ListCategoriesUseCase
  createCategoryItemUseCase: CreateCategoryItemUseCase
  renameCategoryItemUseCase: RenameCategoryItemUseCase
  deleteCategoryItemUseCase: DeleteCategoryItemUseCase
}

function parseCategoryKind(rawKind: string): CategoryKind | null {
  const parsed = categoryKindSchema.safeParse(rawKind)
  return parsed.success ? parsed.data : null
}

async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    return null
  }
}

function registerCreateCategoryRoute(routes: Hono, deps: AdminCategoriesRouteDeps): void {
  routes.post('/:kind', async (c) => {
    const kind = parseCategoryKind(c.req.param('kind'))
    if (!kind) {
      return c.json({ error: 'Invalid category type' }, 400)
    }

    const parsedBody = createCategoryItemSchema.safeParse(await readJsonBody(c.req.raw))
    if (!parsedBody.success) {
      const message = parsedBody.error.issues[0]?.message ?? 'Invalid category name'
      return c.json({ error: message }, 400)
    }

    try {
      const created = await deps.createCategoryItemUseCase.execute({
        kind,
        name: parsedBody.data.name,
        aliases: parsedBody.data.aliases
      })
      return c.json(created, 201)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })
}

function registerRenameCategoryRoute(routes: Hono, deps: AdminCategoriesRouteDeps): void {
  routes.patch('/:kind/:id', async (c) => {
    const kind = parseCategoryKind(c.req.param('kind'))
    if (!kind) {
      return c.json({ error: 'Invalid category type' }, 400)
    }

    const parsedBody = updateCategoryItemSchema.safeParse(await readJsonBody(c.req.raw))
    if (!parsedBody.success) {
      const message = parsedBody.error.issues[0]?.message ?? 'Invalid category name'
      return c.json({ error: message }, 400)
    }

    try {
      const updated = await deps.renameCategoryItemUseCase.execute({
        kind,
        id: c.req.param('id'),
        name: parsedBody.data.name,
        aliases: parsedBody.data.aliases
      })
      return c.json(updated)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })
}

export function createAdminCategoriesRoutes(deps: AdminCategoriesRouteDeps): Hono {
  const routes = new Hono()

  routes.get('/', async (c) => {
    try {
      const catalog = await deps.listCategoriesUseCase.execute()
      return c.json(catalog)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  registerCreateCategoryRoute(routes, deps)
  registerRenameCategoryRoute(routes, deps)

  routes.delete('/:kind/:id', async (c) => {
    const kind = parseCategoryKind(c.req.param('kind'))
    if (!kind) {
      return c.json({ error: 'Invalid category type' }, 400)
    }

    try {
      await deps.deleteCategoryItemUseCase.execute({
        kind,
        id: c.req.param('id')
      })
      return c.json({ deleted: true })
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  return routes
}
