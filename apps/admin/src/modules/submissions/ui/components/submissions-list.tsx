import type { AdminSubmissionItemDto } from 'contracts'
import { AlertCircle, Inbox, RotateCcw } from 'lucide-react'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
  Button,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemSeparator,
  Skeleton
} from 'ui'

import SubmissionRow from './submission-row'

const SKELETON_ROWS = [0, 1, 2, 3, 4] as const

interface SubmissionsListProps {
  items: AdminSubmissionItemDto[]
  selectedId: string | null
  isLoading: boolean
  isError: boolean
  hasActiveFilters: boolean
  onRetry: () => void
  onResetFilters: () => void
  onSelect: (submission: AdminSubmissionItemDto) => void
}

function SubmissionsListSkeleton({ loadingLabel }: { loadingLabel: string }) {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{loadingLabel}</span>
      <ItemGroup className="gap-0 rounded-md border overflow-hidden">
        {SKELETON_ROWS.map((row) => (
          <Fragment key={row}>
            {row > 0 && <ItemSeparator className="my-0" />}
            <Item size="sm" className="rounded-none px-4 py-3">
              <ItemContent className="gap-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3.5 w-12" />
                </div>
                <Skeleton className="h-3.5 w-3/4" />
              </ItemContent>
              <ItemActions>
                <Skeleton className="h-5 w-24 rounded-md" />
                <Skeleton className="h-7 w-16 rounded-md" />
              </ItemActions>
            </Item>
          </Fragment>
        ))}
      </ItemGroup>
    </div>
  )
}

export default function SubmissionsList({
  items,
  selectedId,
  isLoading,
  isError,
  hasActiveFilters,
  onRetry,
  onResetFilters,
  onSelect
}: SubmissionsListProps) {
  const { t } = useTranslation()

  if (isLoading) {
    return <SubmissionsListSkeleton loadingLabel={t('submissions.loading')} />
  }

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>{t('submissions.loadErrorTitle')}</AlertTitle>
        <AlertDescription>{t('submissions.loadErrorDescription')}</AlertDescription>
        <AlertAction>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RotateCcw aria-hidden="true" />
            <span>{t('errors.tryAgain')}</span>
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  if (items.length === 0) {
    return (
      <Empty className="py-12">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Inbox aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>
            {hasActiveFilters ? t('submissions.emptyFilteredTitle') : t('submissions.emptyTitle')}
          </EmptyTitle>
          <EmptyDescription>
            {hasActiveFilters
              ? t('submissions.emptyFilteredDescription')
              : t('submissions.emptyDescription')}
          </EmptyDescription>
        </EmptyHeader>
        {hasActiveFilters && (
          <EmptyContent>
            <Button type="button" variant="outline" size="sm" onClick={onResetFilters}>
              <RotateCcw aria-hidden="true" />
              <span>{t('common.reset')}</span>
            </Button>
          </EmptyContent>
        )}
      </Empty>
    )
  }

  return (
    <ItemGroup className="gap-0 rounded-md border overflow-hidden bg-background">
      {items.map((submission, index) => (
        <Fragment key={submission.id}>
          {index > 0 && <ItemSeparator className="my-0" />}
          <SubmissionRow
            submission={submission}
            isSelected={submission.id === selectedId}
            onSelect={onSelect}
          />
        </Fragment>
      ))}
    </ItemGroup>
  )
}
