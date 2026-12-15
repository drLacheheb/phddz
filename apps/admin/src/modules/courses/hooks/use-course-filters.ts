import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { type CoursePackFilterInput, SEMESTER_CODES, type SemesterCode } from 'contracts'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { CourseFilterState } from '../ui/components/course-filters-bar'

const routeApi = getRouteApi('/_authenticated/courses')
const SEARCH_DEBOUNCE_MS = 200

function isSemesterCode(value: string): value is SemesterCode {
  return (SEMESTER_CODES as readonly string[]).includes(value)
}

function toApiFilters(filters: CourseFilterState, page: number): CoursePackFilterInput {
  const result: CoursePackFilterInput = {}
  if (filters.query.trim().length > 0) {
    result.query = filters.query.trim()
  }
  if (filters.universityId) {
    result.universityId = filters.universityId
  }
  if (isSemesterCode(filters.semester)) {
    result.semester = filters.semester
  }
  if (filters.academicYear) {
    result.academicYear = filters.academicYear
  }
  if (page > 1) {
    result.page = page
  }
  return result
}

function toRouteSearch(filters: CourseFilterState): {
  query?: string | undefined
  universityId?: string | undefined
  semester?: SemesterCode | undefined
  academicYear?: string | undefined
  page?: number | undefined
} {
  return {
    query: filters.query.trim().length > 0 ? filters.query : undefined,
    universityId: filters.universityId || undefined,
    semester: isSemesterCode(filters.semester) ? filters.semester : undefined,
    academicYear: filters.academicYear || undefined,
    page: undefined
  }
}

function useDebouncedQueryDraft(
  urlQuery: string,
  onCommit: (nextQuery: string | undefined) => void
) {
  const [draft, setDraft] = useState<string | null>(null)
  const timerRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    return () => {
      window.clearTimeout(timerRef.current)
    }
  }, [])

  function setQuery(nextValue: string) {
    setDraft(nextValue)
    window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      onCommit(nextValue.trim().length > 0 ? nextValue : undefined)
      setDraft(null)
    }, SEARCH_DEBOUNCE_MS)
  }

  function clearDraft() {
    window.clearTimeout(timerRef.current)
    setDraft(null)
  }

  return { query: draft ?? urlQuery, setQuery, clearDraft }
}

function hasAnyFilter(filters: CourseFilterState): boolean {
  return [filters.query.trim(), filters.universityId, filters.semester, filters.academicYear].some(
    (value) => value.length > 0
  )
}

interface CourseRouteSearch {
  query?: string | undefined
  universityId?: string | undefined
  semester?: SemesterCode | undefined
  academicYear?: string | undefined
  page?: number | undefined
}

function readAppliedFilters(search: CourseRouteSearch): CourseFilterState {
  return {
    query: search.query ?? '',
    universityId: search.universityId ?? '',
    semester: search.semester ?? '',
    academicYear: search.academicYear ?? ''
  }
}

function useCourseFilterActions(
  query: string,
  setQuery: (value: string) => void,
  clearDraft: () => void
) {
  const navigate = useNavigate({ from: '/courses' })
  const setPage = useCallback(
    (nextPage: number, replace = false) => {
      void navigate({
        search: (previous) => ({ ...previous, page: nextPage > 1 ? nextPage : undefined }),
        replace
      })
    },
    [navigate]
  )
  const updateFilters = (next: CourseFilterState) => {
    if (next.query !== query) {
      setQuery(next.query)
      return
    }
    void navigate({ search: toRouteSearch(next), replace: true })
  }
  const resetFilters = () => {
    clearDraft()
    void navigate({ search: {}, replace: true })
  }
  return { setPage, updateFilters, resetFilters }
}

export function useCourseFilters() {
  const search = routeApi.useSearch()
  const navigate = useNavigate({ from: '/courses' })
  const page = search.page ?? 1
  const applied = useMemo(() => readAppliedFilters(search), [search])
  const { query, setQuery, clearDraft } = useDebouncedQueryDraft(applied.query, (nextQuery) => {
    void navigate({
      search: (previous) => ({ ...previous, query: nextQuery, page: undefined }),
      replace: true
    })
  })
  const displayFilters = useMemo(() => ({ ...applied, query }), [applied, query])
  const apiFilters = useMemo(() => toApiFilters(applied, page), [applied, page])
  const actions = useCourseFilterActions(query, setQuery, clearDraft)

  return {
    displayFilters,
    apiFilters,
    page,
    hasActiveFilters: hasAnyFilter(displayFilters),
    ...actions
  }
}
