import { createFileRoute } from '@tanstack/react-router'
import { isValidAcademicYear, semesterCodeSchema } from 'contracts'
import { z } from 'zod'

import CoursesView from '@/modules/courses/ui/views/courses-view'

const coursesSearchSchema = z.object({
  query: z.string().optional().catch(undefined),
  universityId: z.string().optional().catch(undefined),
  semester: semesterCodeSchema.optional().catch(undefined),
  academicYear: z
    .string()
    .refine((value) => isValidAcademicYear(value))
    .optional()
    .catch(undefined),
  page: z.coerce.number().int().min(1).optional().catch(undefined)
})

export const Route = createFileRoute('/_authenticated/courses')({
  validateSearch: (search) => coursesSearchSchema.parse(search),
  component: CoursesView
})
