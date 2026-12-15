import { getRouteApi, useNavigate } from '@tanstack/react-router'
import type { AdminSubmissionsListQueryInput, SubmissionStatus } from 'contracts'
import { useEffect, useMemo, useRef, useState } from 'react'

export type SubmissionStatusFilter = 'all' | SubmissionStatus

export interface SubmissionFilterState {
  status: SubmissionStatusFilter
  query: string
}

const routeApi = getRouteApi('/_authenticated/submissions')
const SEARCH_DEBOUNCE_MS = 200

function toApiFilters(
  status: SubmissionStatusFilter,
  query: string
): AdminSubmissionsListQueryInput {
  const trimmed = query.trim()
  return {
    ...(status !== 'all' ? { status } : {}),
    ...(trimmed.length > 0 ? { query: trimmed } : {})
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

export function useSubmissionFilters() {
  const search = routeApi.useSearch()
  const navigate = useNavigate({ from: '/submissions' })
  const urlQuery = search.query ?? ''
  const status: SubmissionStatusFilter = search.status ?? 'all'

  const { query, setQuery, clearDraft } = useDebouncedSearchDraft(urlQuery, (nextQuery) => {
    void navigate({ search: (previous) => ({ ...previous, query: nextQuery }), replace: true })
  })

  const displayFilters = useMemo<SubmissionFilterState>(() => ({ status, query }), [status, query])
  const apiFilters = useMemo(() => toApiFilters(status, urlQuery), [status, urlQuery])
  const hasActiveFilters = status !== 'all' || query.trim().length > 0

  function setStatus(nextStatus: SubmissionStatusFilter) {
    void navigate({
      search: (previous) => ({
        ...previous,
        status: nextStatus === 'all' ? undefined : nextStatus
      }),
      replace: true
    })
  }

  function resetFilters() {
    clearDraft()
    void navigate({ search: {}, replace: true })
  }

  return { displayFilters, apiFilters, hasActiveFilters, setStatus, setQuery, resetFilters }
}
