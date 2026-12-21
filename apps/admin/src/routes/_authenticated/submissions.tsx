import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { submissionStatusSchema } from 'contracts'
import { z } from 'zod'

import SubmissionsView from '@/modules/submissions/ui/views/submissions-view'

const submissionsSearchSchema = z.object({
  status: submissionStatusSchema.optional().catch(undefined),
  query: z.string().optional().catch(undefined),
  page: z.coerce.number().int().min(1).optional().catch(undefined)
})

export const Route = createFileRoute('/_authenticated/submissions')({
  validateSearch: submissionsSearchSchema,
  search: {
    middlewares: [stripSearchParams({ page: 1 })]
  },
  component: SubmissionsView
})
