import { type AdminSubmissionItemDto, createEmptyPagination } from 'contracts'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ARCHIVE_LIST_PAGE_SIZES, Badge, useResponsivePageSize } from 'ui'

import { useClampPage } from '@/modules/dashboard/hooks/use-clamp-page'
import AdminPagination from '@/modules/dashboard/ui/components/admin-pagination'

import { useSubmissionFilters } from '../../hooks/use-submission-filters'
import { useSubmissions } from '../../hooks/use-submissions'
import SubmissionReviewSheet from '../components/submission-review-sheet'
import SubmissionsFiltersBar from '../components/submissions-filters-bar'
import SubmissionsList from '../components/submissions-list'

function resolveActiveSubmission(
  items: readonly AdminSubmissionItemDto[],
  selected: AdminSubmissionItemDto | null
): AdminSubmissionItemDto | null {
  if (!selected) {
    return null
  }
  return items.find((item) => item.id === selected.id) ?? selected
}

const EMPTY_SUBMISSIONS_LIST = {
  items: [] as AdminSubmissionItemDto[],
  counts: undefined,
  pagination: createEmptyPagination()
}

function useSubmissionsListViewState() {
  const filters = useSubmissionFilters()
  const { setPage } = filters
  const pageSize = useResponsivePageSize(ARCHIVE_LIST_PAGE_SIZES)
  const query = useSubmissions({ ...filters.apiFilters, pageSize })
  const clampPage = useCallback(
    (nextPage: number) => {
      setPage(nextPage, true)
    },
    [setPage]
  )
  const resolvedPage = query.isPlaceholderData ? undefined : query.data?.pagination.page
  useClampPage(resolvedPage, filters.page, clampPage)

  const list = query.data ?? EMPTY_SUBMISSIONS_LIST
  return {
    ...filters,
    items: list.items,
    counts: list.counts,
    totalCount: list.counts?.all ?? 0,
    pagination: list.pagination,
    showPagination: !query.isLoading && !query.isError,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch
  }
}

export default function SubmissionsView() {
  const { t } = useTranslation()
  const state = useSubmissionsListViewState()
  const [selectedSubmission, setSelectedSubmission] = useState<AdminSubmissionItemDto | null>(null)
  const activeSubmission = resolveActiveSubmission(state.items, selectedSubmission)

  return (
    <div className="px-6 md:px-8 py-6 max-w-admin w-full flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight">{t('submissions.title')}</h1>
          <Badge variant="secondary" className="tabular-nums">
            {t('submissions.submissionCount', { count: state.totalCount })}
          </Badge>
        </div>
        <p className="text-sm sm:text-xs text-muted-foreground">{t('submissions.subtitle')}</p>
      </header>

      <SubmissionsFiltersBar
        status={state.displayFilters.status}
        query={state.displayFilters.query}
        counts={state.counts}
        onStatusChange={state.setStatus}
        onQueryChange={state.setQuery}
      />

      <SubmissionsList
        items={state.items}
        selectedId={activeSubmission?.id ?? null}
        isLoading={state.isLoading}
        isError={state.isError}
        hasActiveFilters={state.hasActiveFilters}
        onRetry={() => {
          void state.refetch()
        }}
        onResetFilters={state.resetFilters}
        onSelect={setSelectedSubmission}
      />

      {state.showPagination && (
        <AdminPagination
          pagination={state.pagination}
          onPageChange={(nextPage) => {
            state.setPage(nextPage)
          }}
        />
      )}

      <SubmissionReviewSheet
        submission={activeSubmission}
        onClose={() => {
          setSelectedSubmission(null)
        }}
        onUpdated={setSelectedSubmission}
      />
    </div>
  )
}
