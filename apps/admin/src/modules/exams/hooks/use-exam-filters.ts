import { getRouteApi, useNavigate } from '@tanstack/react-router'
import type { ExamCoefficient, ExamPaperFilterInput } from 'contracts'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { ExamFilterState } from '../ui/components/exam-filters-bar'

const routeApi = getRouteApi('/_authenticated/exams')
const SEARCH_DEBOUNCE_MS = 200

function toApiFilters(filters: ExamFilterState, page: number): ExamPaperFilterInput {
  const result: ExamPaperFilterInput = {}
  if (filters.query.trim().length > 0) {
    result.query = filters.query.trim()
  }
  if (filters.universityId) {
    result.universityId = filters.universityId
  }
  if (filters.year) {
    result.year = Number(filters.year)
  }
  if (filters.coeff === '1' || filters.coeff === '3') {
    result.coeff = Number(filters.coeff) as ExamCoefficient
  }
  if (page > 1) {
    result.page = page
  }
  return result
}

function toRouteSearch(filters: ExamFilterState): {
  query?: string | undefined
  universityId?: string | undefined
  year?: string | undefined
  coeff?: '1' | '3' | undefined
  page?: number | undefined
} {
  let coeff: '1' | '3' | undefined
  if (filters.coeff === '1' || filters.coeff === '3') {
    coeff = filters.coeff
  }

  return {
    query: filters.query.trim().length > 0 ? filters.query : undefined,
    universityId: filters.universityId || undefined,
    year: filters.year || undefined,
    coeff,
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

function hasAnyFilter(filters: ExamFilterState): boolean {
  return [filters.query.trim(), filters.universityId, filters.year, filters.coeff].some(
    (value) => value.length > 0
  )
}

interface ExamRouteSearch {
  query?: string | undefined
  universityId?: string | undefined
  year?: string | undefined
  coeff?: '1' | '3' | undefined
  page?: number | undefined
}

function readAppliedFilters(search: ExamRouteSearch): ExamFilterState {
  return {
    query: search.query ?? '',
    universityId: search.universityId ?? '',
    year: search.year ?? '',
    coeff: search.coeff ?? ''
  }
}

function useExamFilterActions(
  query: string,
  setQuery: (value: string) => void,
  clearDraft: () => void
) {
  const navigate = useNavigate({ from: '/exams' })
  const setPage = useCallback(
    (nextPage: number, replace = false) => {
      void navigate({
        search: (previous) => ({ ...previous, page: nextPage > 1 ? nextPage : undefined }),
        replace
      })
    },
    [navigate]
  )
  const updateFilters = (next: ExamFilterState) => {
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

export function useExamFilters() {
  const search = routeApi.useSearch()
  const navigate = useNavigate({ from: '/exams' })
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
  const actions = useExamFilterActions(query, setQuery, clearDraft)

  return {
    displayFilters,
    apiFilters,
    page,
    hasActiveFilters: hasAnyFilter(displayFilters),
    ...actions
  }
}
