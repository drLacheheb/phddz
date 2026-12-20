import { queryOptions } from '@tanstack/react-query'

import {
  normalizeExamsQueryInput,
  type PublicArchiveFilters,
  type PublicExamsQueryInput
} from '@/modules/exams/lib/exams'

import { getPublicExamDetailFn, getPublicExamsFn } from './exams.functions'

export type { PublicExamsQueryInput }

export const examsQueryKeys = {
  all: ['exams'] as const,
  list: (input: PublicExamsQueryInput) => [...examsQueryKeys.all, 'list', input] as const,
  detail: (id: string) => [...examsQueryKeys.all, 'detail', id] as const
}

export function examsListQueryOptions(filters: PublicArchiveFilters, pageSize?: number) {
  const input = normalizeExamsQueryInput({
    filters,
    ...(pageSize === undefined ? {} : { pageSize })
  })
  return queryOptions({
    queryKey: examsQueryKeys.list(input),
    queryFn: ({ signal }) => getPublicExamsFn({ data: input, signal })
  })
}

export function examDetailQueryOptions(id: string) {
  const normalizedId = id.trim()
  return queryOptions({
    queryKey: examsQueryKeys.detail(normalizedId),
    queryFn: ({ signal }) => getPublicExamDetailFn({ data: { id: normalizedId }, signal })
  })
}
