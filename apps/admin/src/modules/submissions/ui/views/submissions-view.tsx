import type { AdminSubmissionItemDto } from 'contracts'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from 'ui'

import { useSubmissionFilters } from '../../hooks/use-submission-filters'
import { useSubmissions } from '../../hooks/use-submissions'
import SubmissionReviewSheet from '../components/submission-review-sheet'
import SubmissionsFiltersBar from '../components/submissions-filters-bar'
import SubmissionsList from '../components/submissions-list'

export default function SubmissionsView() {
  const { t } = useTranslation()
  const { displayFilters, apiFilters, hasActiveFilters, setStatus, setQuery, resetFilters } =
    useSubmissionFilters()
  const { data, isLoading, isError, refetch } = useSubmissions(apiFilters)
  const [selectedSubmission, setSelectedSubmission] = useState<AdminSubmissionItemDto | null>(null)

  const items = data?.items ?? []
  const totalCount = data?.counts.all ?? 0
  const activeSubmission = selectedSubmission
    ? (items.find((item) => item.id === selectedSubmission.id) ?? selectedSubmission)
    : null

  return (
    <div className="px-6 md:px-8 py-6 max-w-admin w-full flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight">{t('submissions.title')}</h1>
          <Badge variant="secondary" className="tabular-nums">
            {t('submissions.submissionCount', { count: totalCount })}
          </Badge>
        </div>
        <p className="text-sm sm:text-xs text-muted-foreground">{t('submissions.subtitle')}</p>
      </header>

      <SubmissionsFiltersBar
        status={displayFilters.status}
        query={displayFilters.query}
        counts={data?.counts}
        onStatusChange={setStatus}
        onQueryChange={setQuery}
      />

      <SubmissionsList
        items={items}
        selectedId={activeSubmission?.id ?? null}
        isLoading={isLoading}
        isError={isError}
        hasActiveFilters={hasActiveFilters}
        onRetry={() => {
          void refetch()
        }}
        onResetFilters={resetFilters}
        onSelect={setSelectedSubmission}
      />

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
