import { type AdminSubmissionStatusCountsDto, SUBMISSION_STATUSES } from 'contracts'
import { Search, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  Tabs,
  TabsList,
  TabsTrigger
} from 'ui'

import type { SubmissionStatusFilter } from '../../hooks/use-submission-filters'

const STATUS_TABS: readonly SubmissionStatusFilter[] = ['all', ...SUBMISSION_STATUSES]

const EMPTY_COUNTS: AdminSubmissionStatusCountsDto = {
  all: 0,
  new: 0,
  reviewed: 0,
  done: 0,
  archived: 0
}

interface SubmissionsFiltersBarProps {
  status: SubmissionStatusFilter
  query: string
  counts: AdminSubmissionStatusCountsDto | undefined
  onStatusChange: (nextStatus: SubmissionStatusFilter) => void
  onQueryChange: (nextQuery: string) => void
}

export default function SubmissionsFiltersBar({
  status,
  query,
  counts,
  onStatusChange,
  onQueryChange
}: SubmissionsFiltersBarProps) {
  const { t } = useTranslation()
  const resolvedCounts = counts ?? EMPTY_COUNTS

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <Tabs
        value={status}
        onValueChange={(value) => {
          onStatusChange(value as SubmissionStatusFilter)
        }}
        className="w-full sm:w-fit"
      >
        <div className="w-full max-w-full overflow-x-auto sm:w-fit sm:overflow-visible">
          <TabsList aria-label={t('submissions.tabsAria')} className="w-max min-w-full sm:w-fit">
            {STATUS_TABS.map((tab) => (
              <TabsTrigger key={tab} value={tab} className="px-3">
                <span>{t(`submissions.statuses.${tab}`)}</span>
                <span className="text-muted-foreground tabular-nums">
                  ({String(resolvedCounts[tab])})
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </Tabs>

      <InputGroup className="w-full sm:w-64 shrink-0">
        <InputGroupAddon align="inline-start">
          <Search aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label={t('submissions.searchAria')}
          value={query}
          onChange={(event) => {
            onQueryChange(event.target.value)
          }}
          placeholder={t('submissions.searchPlaceholder')}
        />
        {query.length > 0 && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              aria-label={t('common.clearSearch')}
              onClick={() => {
                onQueryChange('')
              }}
            >
              <X aria-hidden="true" />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
    </div>
  )
}
