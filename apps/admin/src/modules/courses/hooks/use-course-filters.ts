import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { type CoursePackFilterInput, SEMESTER_CODES, type SemesterCode } from 'contracts'
import { useEffect, useMemo, useRef, useState } from 'react'

import type { CourseFilterState } from '../ui/components/course-filters-bar'

const routeApi = getRouteApi('/_authenticated/courses')
const SEARCH_DEBOUNCE_MS = 200

function isSemesterCode(value: string): value is SemesterCode {
  return (SEMESTER_CODES as readonly string[]).includes(value)
}

function toApiFilters(filters: CourseFilterState): CoursePackFilterInput {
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
  return result
}

function toRouteSearch(filters: CourseFilterState): {
  query?: string | undefined
  universityId?: string | undefined
  semester?: SemesterCode | undefined
  academicYear?: string | undefined
} {
  return {
    query: filters.query.trim().length > 0 ? filters.query : undefined,
    universityId: filters.universityId || undefined,
    semester: isSemesterCode(filters.semester) ? filters.semester : undefined,
    academicYear: filters.academicYear || undefined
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

export function useCourseFilters() {
  const search = routeApi.useSearch()
  const navigate = useNavigate({ from: '/courses' })
  const urlQuery = search.query ?? ''

  const { query, setQuery, clearDraft } = useDebouncedQueryDraft(urlQuery, (nextQuery) => {
    void navigate({
      search: (previous) => ({ ...previous, query: nextQuery }),
      replace: true
    })
  })

  const appliedFilters = useMemo<CourseFilterState>(
    () => ({
      query: urlQuery,
      universityId: search.universityId ?? '',
      semester: search.semester ?? '',
      academicYear: search.academicYear ?? ''
    }),
    [urlQuery, search.universityId, search.semester, search.academicYear]
  )

  const displayFilters = useMemo<CourseFilterState>(
    () => ({ ...appliedFilters, query }),
    [appliedFilters, query]
  )
  const apiFilters = useMemo(() => toApiFilters(appliedFilters), [appliedFilters])
  const hasActiveFilters = hasAnyFilter(displayFilters)

  function updateFilters(next: CourseFilterState) {
    if (next.query !== query) {
      setQuery(next.query)
      return
    }
    void navigate({ search: toRouteSearch(next), replace: true })
  }

  function resetFilters() {
    clearDraft()
    void navigate({ search: {}, replace: true })
  }

  return { displayFilters, apiFilters, hasActiveFilters, updateFilters, resetFilters }
}
