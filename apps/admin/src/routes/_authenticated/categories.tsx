import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { categoryKindSchema } from 'contracts'
import { z } from 'zod'

import CategoriesView from '@/modules/categories/ui/views/categories-view'

const categoriesSearchSchema = z.object({
  tab: categoryKindSchema.optional().catch(undefined),
  page: z.coerce.number().int().min(1).optional().catch(undefined)
})

export const Route = createFileRoute('/_authenticated/categories')({
  validateSearch: categoriesSearchSchema,
  search: {
    middlewares: [stripSearchParams({ tab: 'universities', page: 1 })]
  },
  component: CategoriesView
})
