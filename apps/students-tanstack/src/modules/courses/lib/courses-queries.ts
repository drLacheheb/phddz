import { queryOptions } from '@tanstack/react-query'

import {
  normalizeCoursesQueryInput,
  type PublicCourseFilters,
  type PublicCoursesQueryInput
} from '@/modules/courses/lib/courses'

import { getPublicCourseDetailFn, getPublicCoursesFn } from './courses.functions'

export type { PublicCoursesQueryInput }

export const coursesQueryKeys = {
  all: ['courses'] as const,
  list: (input: PublicCoursesQueryInput) => [...coursesQueryKeys.all, 'list', input] as const,
  detail: (id: string) => [...coursesQueryKeys.all, 'detail', id] as const
}

/** Builds shared SSR + client React Query options for course pack listings. */
export function coursesListQueryOptions(filters: PublicCourseFilters, pageSize?: number) {
  const input = normalizeCoursesQueryInput({
    filters,
    ...(pageSize === undefined ? {} : { pageSize })
  })
  return queryOptions({
    queryKey: coursesQueryKeys.list(input),
    queryFn: ({ signal }) => getPublicCoursesFn({ data: input, signal })
  })
}

/** Builds shared SSR + client React Query options for a published course pack detail page. */
export function courseDetailQueryOptions(id: string) {
  const normalizedId = id.trim()
  return queryOptions({
    queryKey: coursesQueryKeys.detail(normalizedId),
    queryFn: ({ signal }) => getPublicCourseDetailFn({ data: { id: normalizedId }, signal })
  })
}
