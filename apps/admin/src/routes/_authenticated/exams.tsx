import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { isValidExamYear } from 'contracts'
import { z } from 'zod'

import ExamsView from '@/modules/exams/ui/views/exams-view'

const examsSearchSchema = z.object({
  query: z.string().optional().catch(undefined),
  universityId: z.string().optional().catch(undefined),
  year: z
    .string()
    .refine((value) => /^\d{4}$/.test(value) && isValidExamYear(Number(value)))
    .optional()
    .catch(undefined),
  coeff: z.enum(['1', '3']).optional().catch(undefined),
  page: z.coerce.number().int().min(1).optional().catch(undefined)
})

export const Route = createFileRoute('/_authenticated/exams')({
  validateSearch: examsSearchSchema,
  search: {
    middlewares: [stripSearchParams({ page: 1 })]
  },
  component: ExamsView
})
