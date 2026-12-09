import {
  type CategoryKind,
  categoryKindSchema,
  createCategoryItemSchema,
  updateCategoryItemSchema
} from 'contracts'
import { Hono } from 'hono'

import {
  createCategoryItemUseCase,
  deleteCategoryItemUseCase,
  listCategoriesUseCase,
  renameCategoryItemUseCase
} from '../../../../container'
import { respondWithDomainError } from '../../errors/map-domain-error'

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

export const adminCategoriesRoutes = new Hono()

adminCategoriesRoutes.get('/', async (c) => {
  try {
    const catalog = await listCategoriesUseCase.execute()
    return c.json(catalog)
  } catch (error: unknown) {
    return respondWithDomainError(c, error)
  }
})

adminCategoriesRoutes.post('/:kind', async (c) => {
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
    const created = await createCategoryItemUseCase.execute({
      kind,
      name: parsedBody.data.name
    })
    return c.json(created, 201)
  } catch (error: unknown) {
    return respondWithDomainError(c, error)
  }
})

adminCategoriesRoutes.patch('/:kind/:id', async (c) => {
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
    const updated = await renameCategoryItemUseCase.execute({
      kind,
      id: c.req.param('id'),
      name: parsedBody.data.name
    })
    return c.json(updated)
  } catch (error: unknown) {
    return respondWithDomainError(c, error)
  }
})

adminCategoriesRoutes.delete('/:kind/:id', async (c) => {
  const kind = parseCategoryKind(c.req.param('kind'))
  if (!kind) {
    return c.json({ error: 'Invalid category type' }, 400)
  }

  try {
    await deleteCategoryItemUseCase.execute({
      kind,
      id: c.req.param('id')
    })
    return c.json({ deleted: true })
  } catch (error: unknown) {
    return respondWithDomainError(c, error)
  }
})
