import { getRouteApi, useNavigate } from '@tanstack/react-router'
import type { AdminSubmissionsListQueryInput, SubmissionStatus } from 'contracts'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

export type SubmissionStatusFilter = 'all' | SubmissionStatus

export interface SubmissionFilterState {
  status: SubmissionStatusFilter
  query: string
}

const routeApi = getRouteApi('/_authenticated/submissions')
const SEARCH_DEBOUNCE_MS = 200

function toApiFilters(
  status: SubmissionStatusFilter,
  query: string,
  page: number
): AdminSubmissionsListQueryInput {
  const trimmed = query.trim()
  return {
    ...(status !== 'all' ? { status } : {}),
    ...(trimmed.length > 0 ? { query: trimmed } : {}),
    ...(page > 1 ? { page } : {})
  }
}

function useDebouncedSearchDraft(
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

function useSubmissionFilterActions(clearDraft: () => void) {
  const navigate = useNavigate({ from: '/submissions' })
  const setPage = useCallback(
    (nextPage: number, replace = false) => {
      void navigate({
        search: (previous) => ({ ...previous, page: nextPage > 1 ? nextPage : undefined }),
        replace
      })
    },
    [navigate]
  )
  const setStatus = (nextStatus: SubmissionStatusFilter) => {
    void navigate({
      search: (previous) => ({
        ...previous,
        status: nextStatus === 'all' ? undefined : nextStatus,
        page: undefined
      }),
      replace: true
    })
  }
  const resetFilters = () => {
    clearDraft()
    void navigate({ search: {}, replace: true })
  }
  return { setPage, setStatus, resetFilters }
}

export function useSubmissionFilters() {
  const search = routeApi.useSearch()
  const navigate = useNavigate({ from: '/submissions' })
  const urlQuery = search.query ?? ''
  const status: SubmissionStatusFilter = search.status ?? 'all'
  const page = search.page ?? 1
  const { query, setQuery, clearDraft } = useDebouncedSearchDraft(urlQuery, (nextQuery) => {
    void navigate({
      search: (previous) => ({ ...previous, query: nextQuery, page: undefined }),
      replace: true
    })
  })
  const displayFilters = useMemo<SubmissionFilterState>(() => ({ status, query }), [status, query])
  const apiFilters = useMemo(() => toApiFilters(status, urlQuery, page), [status, urlQuery, page])
  const actions = useSubmissionFilterActions(clearDraft)

  return {
    displayFilters,
    apiFilters,
    page,
    hasActiveFilters: status !== 'all' || query.trim().length > 0,
    setQuery,
    ...actions
  }
}
