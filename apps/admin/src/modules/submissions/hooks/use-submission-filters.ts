import { getRouteApi } from '@tanstack/react-router'
import type { AdminSubmissionsListQueryInput, SubmissionStatus } from 'contracts'
import { useCallback, useMemo } from 'react'

import { useDebouncedQuery } from '@/modules/dashboard/hooks/use-debounced-query'

export type SubmissionStatusFilter = 'all' | SubmissionStatus

export interface SubmissionFilterState {
  status: SubmissionStatusFilter
  query: string
}

const routeApi = getRouteApi('/_authenticated/submissions')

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

function useSubmissionFilterActions(clearDraft: () => void) {
  const navigate = routeApi.useNavigate()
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
  const navigate = routeApi.useNavigate()
  const urlQuery = search.query ?? ''
  const status: SubmissionStatusFilter = search.status ?? 'all'
  const page = search.page ?? 1
  const { query, setQuery, clearDraft } = useDebouncedQuery(urlQuery, (nextQuery) => {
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
