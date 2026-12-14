import type { PublicSearchResponseDto } from 'contracts'
import { AlertCircle, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
  Button,
  ToggleGroup,
  ToggleGroupItem
} from 'ui'

import {
  MatchingMaterialsRow,
  SearchCoursesSection,
  SearchEmptyResults,
  SearchExamsSection,
  SearchSkeleton
} from './search-result-sections'

type ResultScope = 'all' | 'exams' | 'courses'

interface SearchResultsPanelProps {
  results: PublicSearchResponseDto
  isLoading: boolean
  hasError: boolean
  onRetry: () => void
}

function SearchResultsToolbar({
  results,
  totalCount,
  scope,
  onScopeChange
}: {
  results: PublicSearchResponseDto
  totalCount: number
  scope: ResultScope
  onScopeChange: (next: ResultScope) => void
}) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm sm:text-xs text-muted-foreground tabular-nums">
        {t('home.search.resultSummary', { count: totalCount, query: results.query })}
      </p>
      <ToggleGroup
        variant="outline"
        spacing={0}
        aria-label={t('home.search.scopeAria')}
        className="flex-wrap"
        value={[scope]}
        onValueChange={(values) => {
          const next = values[0]
          if (next === 'all' || next === 'exams' || next === 'courses') {
            onScopeChange(next)
          }
        }}
      >
        <ToggleGroupItem value="all">
          {t('home.search.tabs.all', { count: totalCount })}
        </ToggleGroupItem>
        <ToggleGroupItem value="exams">
          {t('home.search.tabs.exams', { count: results.exams.length })}
        </ToggleGroupItem>
        <ToggleGroupItem value="courses">
          {t('home.search.tabs.courses', { count: results.coursePacks.length })}
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  )
}

export default function SearchResultsPanel({
  results,
  isLoading,
  hasError,
  onRetry
}: SearchResultsPanelProps) {
  const { t } = useTranslation()
  const [scope, setScope] = useState<ResultScope>('all')

  if (isLoading) {
    return <SearchSkeleton label={t('home.search.loading')} />
  }

  if (hasError) {
    return (
      <Alert variant="destructive" className="w-full max-w-search text-start">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>{t('home.search.errorTitle')}</AlertTitle>
        <AlertDescription>{t('common.loadErrorDescription')}</AlertDescription>
        <AlertAction>
          <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
            <RotateCcw aria-hidden="true" />
            <span>{t('common.retry')}</span>
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  const totalCount = results.exams.length + results.coursePacks.length
  const showEmpty = totalCount === 0 && results.materials.length === 0

  if (showEmpty) {
    return (
      <div
        aria-label={t('home.search.resultsAria')}
        className="w-full max-w-search text-start flex flex-col gap-5 pt-2"
      >
        <SearchEmptyResults />
      </div>
    )
  }

  return (
    <div
      aria-label={t('home.search.resultsAria')}
      className="w-full max-w-search text-start flex flex-col gap-5 pt-2"
    >
      <SearchResultsToolbar
        results={results}
        totalCount={totalCount}
        scope={scope}
        onScopeChange={setScope}
      />
      {scope === 'all' && <MatchingMaterialsRow materials={results.materials} />}
      {scope !== 'courses' && <SearchExamsSection exams={results.exams} />}
      {scope !== 'exams' && <SearchCoursesSection coursePacks={results.coursePacks} />}
    </div>
  )
}
